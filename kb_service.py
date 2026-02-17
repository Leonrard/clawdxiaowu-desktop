#!/usr/bin/env python3
"""
知识库管理服务 - FastAPI (仅API)
端口: 3000
"""

import os
import json
from pathlib import Path
from typing import List
from datetime import datetime

from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.responses import JSONResponse, FileResponse
from fastapi.middleware.cors import CORSMiddleware
from pypdf import PdfReader
from docx import Document
from pymilvus import MilvusClient
import requests
import tiktoken

# 配置
EMBEDDING_API_KEY = os.environ.get('EMBEDDING_API_KEY', 'sk-edsqqcdsyjftrvxhxmhorylyieeeqrrwfujubikaxpvphqsq')
EMBEDDING_MODEL = os.environ.get('EMBEDDING_MODEL', 'BAAI/bge-m3')
MILVUS_DB_PATH = os.path.expanduser("~/milvus_kb.db")

KB_BASE_DIR = Path("/root/ai-agent-platform---front-end/knowledge_bases")
KB_BASE_DIR.mkdir(parents=True, exist_ok=True)

UPLOAD_DIR = Path("/root/ai-agent-platform---front-end/uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="知识库管理API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Embedding
class SiliconFlowEmbeddings:
    def __init__(self, api_key: str, model: str = "BAAI/bge-m3"):
        self.api_key = api_key
        self.model = model
        self.max_tokens = {"BAAI/bge-m3": 8192}
        self.max_batch_size = 32
        self.max_tokens_per_text = self.max_tokens.get(model, 512)
        try:
            self.tokenizer = tiktoken.get_encoding("cl100k_base")
        except:
            self.tokenizer = None

    def _truncate_text(self, text: str) -> str:
        if not text or not text.strip():
            return "无内容"
        if self.tokenizer:
            tokens = self.tokenizer.encode(text)
            if len(tokens) > self.max_tokens_per_text:
                text = self.tokenizer.decode(tokens[:self.max_tokens_per_text - 100])
        return text.strip() or "无内容"

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []
        all_embeddings = []
        for i in range(0, len(texts), self.max_batch_size):
            batch = [self._truncate_text(t) for t in texts[i:i + self.max_batch_size]]
            try:
                resp = requests.post(
                    "https://api.siliconflow.cn/v1/embeddings",
                    json={"model": self.model, "input": batch, "encoding_format": "float"},
                    headers={"Authorization": f"Bearer {self.api_key}"}, timeout=120
                )
                if resp.status_code == 200:
                    data = sorted(resp.json()["data"], key=lambda x: x["index"])
                    all_embeddings.extend([item["embedding"] for item in data])
                else:
                    all_embeddings.extend([[0.0] * 1024 for _ in batch])
            except:
                all_embeddings.extend([[0.0] * 1024 for _ in batch])
        return all_embeddings

    def embed_query(self, text: str) -> List[float]:
        text = self._truncate_text(text)
        try:
            resp = requests.post(
                "https://api.siliconflow.cn/v1/embeddings",
                json={"model": self.model, "input": [text], "encoding_format": "float"},
                headers={"Authorization": f"Bearer {self.api_key}"}, timeout=60
            )
            if resp.status_code == 200:
                return resp.json()["data"][0]["embedding"]
        except:
            pass
        return [0.0] * 1024


class KnowledgeBase:
    def __init__(self, kb_id: str):
        self.kb_id = kb_id
        self.kb_dir = KB_BASE_DIR / kb_id
        self.kb_dir.mkdir(parents=True, exist_ok=True)
        self.meta_file = self.kb_dir / 'meta.json'
        self.embeddings = SiliconFlowEmbeddings(EMBEDDING_API_KEY, EMBEDDING_MODEL)
        self.milvus = MilvusClient(MILVUS_DB_PATH)
        safe_id = "".join(c if c.isalnum() else "_" for c in kb_id)
        self.collection_name = f"kb_{safe_id}"
        self._load_meta()

    def _load_meta(self):
        if self.meta_file.exists():
            with open(self.meta_file, 'r') as f:
                self.meta = json.load(f)
        else:
            self.meta = {
                'kb_id': self.kb_id, 'name': self.kb_id, 'files': [],
                'chunk_count': 0, 'created_at': '', 'updated_at': '',
                'config': {'chunk_size': 500, 'chunk_overlap': 50, 'embedding_model': EMBEDDING_MODEL}
            }

    def _save_meta(self):
        with open(self.meta_file, 'w') as f:
            json.dump(self.meta, f, ensure_ascii=False, indent=2)

    def _get_or_create_collection(self):
        try:
            if not self.milvus.has_collection(self.collection_name):
                self.milvus.create_collection(
                    collection_name=self.collection_name, dimension=1024,
                    primary_field_name="id", vector_field_name="vector",
                    id_type="int", metric_type="COSINE", auto_id=True
                )
        except:
            pass

    def parse_file(self, file_path: str) -> List[str]:
        texts = []
        ext = os.path.splitext(file_path)[1].lower()
        try:
            if ext == '.pdf':
                for page in PdfReader(file_path).pages:
                    if page.extract_text():
                        texts.append(page.extract_text())
            elif ext in ['.docx', '.doc']:
                for para in Document(file_path).paragraphs:
                    if para.text.strip():
                        texts.append(para.text)
            elif ext in ['.txt', '.md']:
                with open(file_path, 'r', encoding='utf-8') as f:
                    texts.append(f.read())
            else:
                with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                    texts.append(f.read())
        except:
            pass
        return texts

    def chunk_text(self, texts: List[str], file_path: str, chunk_size: int = 500, overlap: int = 50) -> List[dict]:
        chunks = []
        for text in texts:
            paras = text.split('\n\n')
            current = ""
            for para in paras:
                if len(current) + len(para) <= chunk_size:
                    current += para + "\n\n"
                else:
                    if current.strip():
                        chunks.append({'content': current.strip(), 'source': os.path.basename(file_path)})
                    current = para + "\n\n"
            if current.strip():
                chunks.append({'content': current.strip(), 'source': os.path.basename(file_path)})
        return chunks

    def add_file(self, file_path: str, chunk_size: int = 500, overlap: int = 50) -> dict:
        texts = self.parse_file(file_path)
        if not texts:
            return {'success': False, 'error': '无法解析文件'}
        
        chunks = self.chunk_text(texts, file_path, chunk_size, overlap)
        contents = [c['content'] for c in chunks]
        embeddings = self.embeddings.embed_documents(contents)
        
        self._get_or_create_collection()
        data = [{"vector": embeddings[i], "content": chunks[i]['content'], "source": chunks[i]['source']} for i in range(len(chunks))]
        self.milvus.insert(collection_name=self.collection_name, data=data)
        
        file_name = os.path.basename(file_path)
        file_info = {'name': file_name, 'ext': os.path.splitext(file_name)[1], 'added_at': datetime.now().isoformat(), 'chunk_count': len(chunks)}
        
        for i, f in enumerate(self.meta['files']):
            if f['name'] == file_name:
                self.meta['files'][i] = file_info
                break
        else:
            self.meta['files'].append(file_info)
        
        self.meta['chunk_count'] = sum(f['chunk_count'] for f in self.meta['files'])
        self.meta['updated_at'] = datetime.now().isoformat()
        if not self.meta['created_at']:
            self.meta['created_at'] = datetime.now().isoformat()
        self._save_meta()
        
        return {'success': True, 'file': file_name, 'chunks': len(chunks), 'total_chunks': self.meta['chunk_count']}

    def search(self, query: str, top_k: int = 5) -> List[dict]:
        query_emb = self.embeddings.embed_query(query)
        try:
            results = self.milvus.search(collection_name=self.collection_name, data=[query_emb], limit=top_k, output_fields=["content", "source"])
            if results and len(results) > 0:
                return [{'content': h['entity']['content'], 'source': h['entity']['source'], 'score': 1 - h['distance']} for h in results[0]]
        except:
            pass
        return []

    def get_info(self) -> dict:
        return self.meta

    def delete_file(self, file_name: str) -> dict:
        self.meta['files'] = [f for f in self.meta['files'] if f['name'] != file_name]
        self.meta['chunk_count'] = sum(f['chunk_count'] for f in self.meta['files'])
        self.meta['updated_at'] = datetime.now().isoformat()
        self._save_meta()
        
        try:
            if self.milvus.has_collection(self.collection_name):
                results = self.milvus.query(collection_name=self.collection_name, filter="source != ''", output_fields=["id", "content", "source"], limit=10000)
                self.milvus.drop_collection(self.collection_name)
                if results:
                    self._get_or_create_collection()
                    remaining = [r for r in results if r['source'] != file_name]
                    if remaining:
                        contents = [r['content'] for r in remaining]
                        embeddings = self.embeddings.embed_documents(contents)
                        data = [{"vector": embeddings[i], "content": remaining[i]['content'], "source": remaining[i]['source']} for i in range(len(remaining))]
                        self.milvus.insert(collection_name=self.collection_name, data=data)
        except:
            pass
        
        return {'success': True, 'remaining_files': len(self.meta['files'])}


# API Endpoints
@app.get("/api/knowledge-bases")
async def list_knowledge_bases():
    kbs = []
    for kb_dir in KB_BASE_DIR.iterdir():
        if kb_dir.is_dir():
            meta_file = kb_dir / 'meta.json'
            if meta_file.exists():
                with open(meta_file, 'r') as f:
                    kbs.append(json.load(f))
    return {"success": True, "data": kbs}


@app.post("/api/knowledge-bases")
async def create_knowledge_base(kb_id: str = Form(...), name: str = Form(...)):
    kb = KnowledgeBase(kb_id)
    kb.meta['name'] = name
    kb._save_meta()
    return {"success": True, "kb_id": kb_id}


@app.get("/api/knowledge-bases/{kb_id}")
async def get_knowledge_base(kb_id: str):
    kb = KnowledgeBase(kb_id)
    return {"success": True, "data": kb.get_info()}


@app.post("/api/knowledge-bases/{kb_id}/files")
async def upload_file(kb_id: str, file: UploadFile = File(...), chunk_size: int = Form(500), chunk_overlap: int = Form(50)):
    # 保存到上传目录
    file_path = UPLOAD_DIR / file.filename
    with open(file_path, 'wb') as f:
        f.write(await file.read())
    
    # 同时保存一份到知识库目录（以便后续重解析）
    kb_dir = KB_BASE_DIR / kb_id
    kb_dir.mkdir(parents=True, exist_ok=True)
    kb_file_path = kb_dir / file.filename
    import shutil
    shutil.copy(file_path, kb_file_path)
    
    kb = KnowledgeBase(kb_id)
    result = kb.add_file(str(file_path), chunk_size, chunk_overlap)
    
    # 删除上传临时文件
    try:
        os.remove(file_path)
    except:
        pass
    
    return result


@app.post("/api/knowledge-bases/{kb_id}/files/{filename}/parse")
async def parse_file(kb_id: str, filename: str, chunk_size: int = Form(500), chunk_overlap: int = Form(50)):
    file_path = KB_BASE_DIR / kb_id / filename
    if not file_path.exists():
        # 检查是否已经解析过
        kb = KnowledgeBase(kb_id)
        for f in kb.meta.get('files', []):
            if f['name'] == filename and f.get('chunk_count', 0) > 0:
                return {"success": True, "message": "文件已解析完成，无需重新解析", "chunks": f['chunk_count']}
        raise HTTPException(status_code=404, detail="原始文件不存在，请重新上传文件")
    
    kb = KnowledgeBase(kb_id)
    return kb.add_file(str(file_path), chunk_size, chunk_overlap)


@app.post("/api/knowledge-bases/{kb_id}/search")
async def search_knowledge_base(kb_id: str, query: str = Form(...), top_k: int = Form(5)):
    kb = KnowledgeBase(kb_id)
    return {"success": True, "data": kb.search(query, top_k)}


@app.delete("/api/knowledge-bases/{kb_id}/files/{filename}")
async def delete_file(kb_id: str, filename: str):
    kb = KnowledgeBase(kb_id)
    return kb.delete_file(filename)


@app.delete("/api/knowledge-bases/{kb_id}")
async def delete_knowledge_base(kb_id: str):
    kb_dir = KB_BASE_DIR / kb_id
    if kb_dir.exists():
        import shutil
        shutil.rmtree(kb_dir)
    try:
        client = MilvusClient(MILVUS_DB_PATH)
        safe_id = "".join(c if c.isalnum() else "_" for c in kb_id)
        if client.has_collection(f"kb_{safe_id}"):
            client.drop_collection(f"kb_{safe_id}")
    except:
        pass
    return {"success": True}


@app.get("/api/knowledge-bases/{kb_id}/files/{filename}/preview")
async def preview_file(kb_id: str, filename: str):
    file_path = KB_BASE_DIR / kb_id / filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="文件不存在")
    
    ext = os.path.splitext(filename)[1].lower()
    try:
        if ext in ['.txt', '.md']:
            with open(file_path, 'r', encoding='utf-8') as f:
                return {"success": True, "content": f.read()[:50000], "type": "text"}
        elif ext == '.pdf':
            text = ""
            for page in PdfReader(file_path).pages:
                text += page.extract_text() or ""
            return {"success": True, "content": text[:50000], "type": "text"}
        elif ext in ['.docx', '.doc']:
            text = "\n".join([p.text for p in Document(file_path).paragraphs])
            return {"success": True, "content": text[:50000], "type": "text"}
        return {"success": True, "content": "不支持预览", "type": "text"}
    except Exception as e:
        return {"success": False, "error": str(e)}


@app.get("/api/knowledge-bases/{kb_id}/files/{filename}/download")
async def download_file(kb_id: str, filename: str):
    file_path = KB_BASE_DIR / kb_id / filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="文件不存在")
    return FileResponse(path=str(file_path), filename=filename)


@app.get("/")
async def root():
    return JSONResponse({
        "name": "知识库管理API",
        "version": "1.0.0",
        "docs": "/docs",
        "workbench_url": "http://localhost:5000"
    })


if __name__ == "__main__":
    import uvicorn
    print("""
╔═══════════════════════════════════════════╗
║     📚 知识库API服务已启动               ║
║     访问地址: http://localhost:3000      ║
║     工作台: http://localhost:5000        ║
╚═══════════════════════════════════════════╝
    """)
    uvicorn.run(app, host="0.0.0.0", port=3000)
