#!/usr/bin/env python3
"""
知识库服务 - 使用Milvus向量数据库 + SiliconFlow Embedding
"""

import os
import json
import requests
import tiktoken
from pathlib import Path
from typing import List, Dict, Any, Optional
from pypdf import PdfReader
from docx import Document

# Milvus
from pymilvus import MilvusClient

# 配置
EMBEDDING_API_KEY = os.environ.get('EMBEDDING_API_KEY', 'sk-edsqqcdsyjftrvxhxmhorylyieeeqrrwfujubikaxpvphqsq')
EMBEDDING_MODEL = os.environ.get('EMBEDDING_MODEL', 'BAAI/bge-m3')
EMBEDDING_BASE_URL = "https://api.siliconflow.cn/v1/embeddings"
MILVUS_DB_PATH = os.path.expanduser("~/milvus_kb.db")

# 知识库存储目录
KB_BASE_DIR = Path('/root/ai-agent-platform---front-end/knowledge_bases')
KB_BASE_DIR.mkdir(exist_ok=True)


class SiliconFlowEmbeddings:
    """硅基流动 Embedding 模型"""
    
    def __init__(self, api_key: str, model: str = "BAAI/bge-m3"):
        self.api_key = api_key
        self.model = model
        self.base_url = "https://api.siliconflow.cn/v1/embeddings"
        
        self.max_tokens = {
            "BAAI/bge-large-zh-v1.5": 512,
            "BAAI/bge-large-en-v1.5": 512,
            "netease-youdao/bce-embedding-base_v1": 512,
            "BAAI/bge-m3": 8192,
            "Pro/BAAI/bge-m3": 8192,
            "Qwen/Qwen3-Embedding-8B": 32768,
            "Qwen/Qwen3-Embedding-4B": 32768,
            "Qwen/Qwen3-Embedding-0.6B": 32768,
        }
        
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
                truncated_tokens = tokens[:self.max_tokens_per_text - 100]
                text = self.tokenizer.decode(truncated_tokens)
        else:
            max_chars = self.max_tokens_per_text * 2
            if len(text) > max_chars:
                text = text[:max_chars]
        
        return text.strip() or "无内容"

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []
        
        embeddings = []
        
        for i in range(0, len(texts), self.max_batch_size):
            batch_texts = texts[i:i + self.max_batch_size]
            processed = [self._truncate_text(t) for t in batch_texts]
            
            try:
                payload = {
                    "model": self.model,
                    "input": processed,
                    "encoding_format": "float"
                }
                headers = {
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/json"
                }
                
                response = requests.post(
                    self.base_url,
                    json=payload,
                    headers=headers,
                    timeout=120
                )
                
                if response.status_code == 200:
                    result = response.json()
                    data = sorted(result["data"], key=lambda x: x["index"])
                    batch_emb = [item["embedding"] for item in data]
                    embeddings.extend(batch_emb)
                else:
                    print(f"API Error: {response.status_code}")
                    embeddings.extend([[0.0] * 1024 for _ in batch_texts])
                    
            except Exception as e:
                print(f"Error: {e}")
                embeddings.extend([[0.0] * 1024 for _ in batch_texts])
        
        return embeddings

    def embed_query(self, text: str) -> List[float]:
        processed = self._truncate_text(text)
        
        try:
            payload = {
                "model": self.model,
                "input": [processed],
                "encoding_format": "float"
            }
            headers = {
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json"
            }
            
            response = requests.post(
                self.base_url,
                json=payload,
                headers=headers,
                timeout=60
            )
            
            if response.status_code == 200:
                result = response.json()
                return result["data"][0]["embedding"]
            else:
                return [0.0] * 1024
                
        except Exception as e:
            print(f"Error: {e}")
            return [0.0] * 1024


class KnowledgeBase:
    """知识库管理 - 使用Milvus"""
    
    def __init__(self, kb_id: str):
        self.kb_id = kb_id
        self.kb_dir = KB_BASE_DIR / kb_id
        self.kb_dir.mkdir(exist_ok=True)
        self.meta_file = self.kb_dir / 'meta.json'
        self.embeddings = SiliconFlowEmbeddings(EMBEDDING_API_KEY, EMBEDDING_MODEL)
        
        # Milvus 客户端 (lite 模式)
        self.milvus = MilvusClient(MILVUS_DB_PATH)
        
        # 集合名称 (只允许字母数字下划线)
        safe_kb_id = "".join(c if c.isalnum() else "_" for c in kb_id)
        self.collection_name = f"kb_{safe_kb_id}"
        
        # 加载元数据
        if self.meta_file.exists():
            with open(self.meta_file, 'r', encoding='utf-8') as f:
                self.meta = json.load(f)
        else:
            self.meta = {
                'kb_id': kb_id,
                'name': kb_id,
                'files': [],
                'chunk_count': 0,
                'created_at': '',
                'updated_at': '',
                'config': {
                    'chunk_size': 500,
                    'chunk_overlap': 50,
                    'embedding_model': EMBEDDING_MODEL
                }
            }
    
    def _get_or_create_collection(self):
        """获取或创建Milvus集合"""
        try:
            # 检查集合是否存在
            if not self.milvus.has_collection(self.collection_name):
                # 创建集合 - 使用384维向量 (bge-m3)
                self.milvus.create_collection(
                    collection_name=self.collection_name,
                    dimension=1024,  # BGE-M3 输出1024维
                    primary_field_name="id",
                    vector_field_name="vector",
                    id_type="int",
                    metric_type="COSINE",
                    auto_id=True
                )
                print(f"Created collection: {self.collection_name}")
            return True
        except Exception as e:
            print(f"Collection error: {e}")
            return False
    
    def save_meta(self):
        with open(self.meta_file, 'w', encoding='utf-8') as f:
            json.dump(self.meta, f, ensure_ascii=False, indent=2)
    
    def parse_file(self, file_path: str, file_ext: str) -> List[str]:
        texts = []
        
        try:
            if file_ext.lower() == '.pdf':
                reader = PdfReader(file_path)
                for page in reader.pages:
                    text = page.extract_text()
                    if text:
                        texts.append(text)
                        
            elif file_ext.lower() in ['.docx', '.doc']:
                doc = Document(file_path)
                for para in doc.paragraphs:
                    if para.text.strip():
                        texts.append(para.text)
                        
            elif file_ext.lower() == '.txt':
                with open(file_path, 'r', encoding='utf-8') as f:
                    for line in f:
                        if line.strip():
                            texts.append(line.strip())
                            
            elif file_ext.lower() == '.md':
                with open(file_path, 'r', encoding='utf-8') as f:
                    texts.append(f.read())
            
            else:
                with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                    texts.append(f.read())
                    
        except Exception as e:
            print(f"Parse error: {e}")
            
        return texts
    
    def chunk_text(self, texts: List[str], file_path: str, chunk_size: int = 500, overlap: int = 50) -> List[Dict]:
        chunks = []
        chunk_id = 0
        
        for text in texts:
            paragraphs = text.split('\n\n')
            current_chunk = ""
            
            for para in paragraphs:
                if len(current_chunk) + len(para) <= chunk_size:
                    current_chunk += para + "\n\n"
                else:
                    if current_chunk.strip():
                        chunks.append({
                            'chunk_id': chunk_id,
                            'content': current_chunk.strip(),
                            'source': os.path.basename(file_path)
                        })
                        chunk_id += 1
                    
                    if overlap > 0 and len(current_chunk) > overlap:
                        current_chunk = current_chunk[-overlap:] + para + "\n\n"
                    else:
                        current_chunk = para + "\n\n"
            
            if current_chunk.strip():
                chunks.append({
                    'chunk_id': chunk_id,
                    'content': current_chunk.strip(),
                    'source': os.path.basename(file_path)
                })
                chunk_id += 1
        
        return chunks
    
    def add_file(self, file_path: str, config: Optional[Dict] = None) -> Dict:
        from datetime import datetime
        
        file_ext = os.path.splitext(file_path)[1]
        file_name = os.path.basename(file_path)
        
        chunk_size = config.get('chunk_size', 500) if config else 500
        overlap = config.get('chunk_overlap', 50) if config else 50
        
        # 解析文件
        texts = self.parse_file(file_path, file_ext)
        
        if not texts:
            return {'success': False, 'error': '无法解析文件内容'}
        
        # 分块
        chunks = self.chunk_text(texts, file_path, chunk_size, overlap)
        
        # 生成嵌入
        contents = [c['content'] for c in chunks]
        print(f"Generating embeddings for {len(contents)} chunks...")
        embeddings = self.embeddings.embed_documents(contents)
        
        # 确保Milvus集合存在
        self._get_or_create_collection()
        
        # 插入Milvus
        data = []
        for i, chunk in enumerate(chunks):
            data.append({
                "vector": embeddings[i] if i < len(embeddings) else [0.0] * 1024,
                "content": chunk['content'],
                "source": chunk['source']
            })
        
        self.milvus.insert(
            collection_name=self.collection_name,
            data=data
        )
        
        print(f"Inserted {len(data)} vectors to Milvus")
        
        # 更新元数据
        file_info = {
            'name': file_name,
            'ext': file_ext,
            'added_at': datetime.now().isoformat(),
            'chunk_count': len(chunks)
        }
        
        existing = [i for i, f in enumerate(self.meta['files']) if f['name'] == file_name]
        if existing:
            self.meta['files'][existing[0]] = file_info
        else:
            self.meta['files'].append(file_info)
        
        if config:
            self.meta['config'].update(config)
        
        self.meta['chunk_count'] = sum(f['chunk_count'] for f in self.meta['files'])
        self.meta['updated_at'] = datetime.now().isoformat()
        
        if not self.meta['created_at']:
            self.meta['created_at'] = datetime.now().isoformat()
        
        self.save_meta()
        
        return {
            'success': True,
            'file': file_name,
            'chunks': len(chunks),
            'total_chunks': self.meta['chunk_count']
        }
    
    def search(self, query: str, top_k: int = 5) -> List[Dict]:
        """检索知识库"""
        query_embedding = self.embeddings.embed_query(query)
        
        try:
            results = self.milvus.search(
                collection_name=self.collection_name,
                data=[query_embedding],
                limit=top_k,
                output_fields=["content", "source"]
            )
            
            search_results = []
            if results and len(results) > 0:
                for hit in results[0]:
                    search_results.append({
                        'content': hit['entity']['content'],
                        'source': hit['entity']['source'],
                        'score': 1 - hit['distance']  # 转换距离为相似度
                    })
            
            return search_results
            
        except Exception as e:
            print(f"Search error: {e}")
            return []
    
    def get_info(self) -> Dict:
        return self.meta
    
    def delete_file(self, file_name: str) -> Dict:
        """删除知识库中的文件 - 需要重建集合"""
        # 标记删除
        self.meta['files'] = [f for f in self.meta['files'] if f['name'] != file_name]
        self.meta['chunk_count'] = sum(f['chunk_count'] for f in self.meta['files'])
        
        from datetime import datetime
        self.meta['updated_at'] = datetime.now().isoformat()
        
        # 重建集合（删除旧的，重新插入剩余的）
        try:
            if self.milvus.has_collection(self.collection_name):
                # 获取所有数据 - 使用 filter 表达式
                results = self.milvus.query(
                    collection_name=self.collection_name,
                    filter="source != ''",
                    output_fields=["id", "content", "source"],
                    limit=10000
                )
                
                # 删除集合
                self.milvus.drop_collection(self.collection_name)
                
                # 重新创建并插入非该文件的数据
                if results:
                    self._get_or_create_collection()
                    
                    remaining = [r for r in results if r['source'] != file_name]
                    if remaining:
                        # 重新生成嵌入
                        contents = [r['content'] for r in remaining]
                        embeddings = self.embeddings.embed_documents(contents)
                        
                        data = []
                        for i, r in enumerate(remaining):
                            data.append({
                                "vector": embeddings[i],
                                "content": r['content'],
                                "source": r['source']
                            })
                        
                        self.milvus.insert(
                            collection_name=self.collection_name,
                            data=data
                        )
        except Exception as e:
            print(f"Delete error: {e}")
        
        self.save_meta()
        
        return {'success': True, 'remaining_files': len(self.meta['files'])}


def list_knowledge_bases() -> List[Dict]:
    """列出所有知识库"""
    kbs = []
    
    for kb_dir in KB_BASE_DIR.iterdir():
        if kb_dir.is_dir():
            meta_file = kb_dir / 'meta.json'
            if meta_file.exists():
                with open(meta_file, 'r', encoding='utf-8') as f:
                    meta = json.load(f)
                    kbs.append(meta)
            else:
                kbs.append({
                    'kb_id': kb_dir.name,
                    'name': kb_dir.name,
                    'files': [],
                    'chunk_count': 0
                })
    
    return kbs


def delete_knowledge_base(kb_id: str) -> Dict:
    """删除知识库"""
    kb_dir = KB_BASE_DIR / kb_id
    
    # 删除Milvus集合
    try:
        client = MilvusClient(MILVUS_DB_PATH)
        if client.has_collection(f"kb_{kb_id}"):
            client.drop_collection(f"kb_{kb_id}")
    except Exception as e:
        print(f"Drop collection error: {e}")
    
    # 删除目录
    if kb_dir.exists():
        import shutil
        shutil.rmtree(kb_dir)
        return {'success': True}
    
    return {'success': False, 'error': '知识库不存在'}


# CLI 接口
if __name__ == '__main__':
    import argparse
    
    parser = argparse.ArgumentParser(description='知识库管理 (Milvus版)')
    parser.add_argument('command', choices=['list', 'create', 'add', 'search', 'info', 'delete', 'delete-kb'])
    parser.add_argument('--kb', '--knowledge-base', dest='kb', help='知识库ID')
    parser.add_argument('--file', help='文件路径')
    parser.add_argument('--query', '-q', help='查询内容')
    parser.add_argument('--query-file', help='查询文件')
    parser.add_argument('--top-k', type=int, default=5, help='返回结果数量')
    parser.add_argument('--name', help='知识库名称')
    parser.add_argument('--chunk-size', type=int, default=500, help='分块大小')
    parser.add_argument('--chunk-overlap', type=int, default=50, help='分块重叠')
    
    args = parser.parse_args()
    
    if args.command == 'list':
        kbs = list_knowledge_bases()
        print(json.dumps(kbs, ensure_ascii=False, indent=2))
        
    elif args.command == 'create':
        if not args.kb:
            print("Error: --kb required")
        
        kb = KnowledgeBase(args.kb)
        if args.name:
            kb.meta['name'] = args.name
        kb.save_meta()
        print(json.dumps({'success': True, 'kb_id': args.kb}, ensure_ascii=False))
        
    elif args.command == 'add':
        if not args.kb or not args.file:
            print("Error: --kb and --file required")
        
        kb = KnowledgeBase(args.kb)
        config = {
            'chunk_size': args.chunk_size,
            'chunk_overlap': args.chunk_overlap
        }
        result = kb.add_file(args.file, config)
        print(json.dumps(result, ensure_ascii=False, indent=2))
        
    elif args.command == 'search':
        if not args.kb:
            print("Error: --kb required")
        
        query = args.query
        if args.query_file:
            with open(args.query_file, 'r', encoding='utf-8') as f:
                query = f.read()
        
        if not query:
            print("Error: --query or --query-file required")
        
        kb = KnowledgeBase(args.kb)
        results = kb.search(query, args.top_k)
        print(json.dumps(results, ensure_ascii=False, indent=2))
        
    elif args.command == 'info':
        if not args.kb:
            print("Error: --kb required")
        
        kb = KnowledgeBase(args.kb)
        print(json.dumps(kb.get_info(), ensure_ascii=False, indent=2))
        
    elif args.command == 'delete':
        if not args.kb or not args.file:
            print("Error: --kb and --file required")
        
        kb = KnowledgeBase(args.kb)
        result = kb.delete_file(args.file)
        print(json.dumps(result, ensure_ascii=False))
        
    elif args.command == 'delete-kb':
        if not args.kb:
            print("Error: --kb required")
        
        result = delete_knowledge_base(args.kb)
        print(json.dumps(result, ensure_ascii=False))
