import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mammoth from 'mammoth';
import XLSX from 'xlsx';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 动态导入 pdf-parse
let pdfParse;
async function getPdfParse() {
  if (!pdfParse) {
    pdfParse = (await import('pdf-parse')).default;
  }
  return pdfParse;
}

/**
 * 文档解析器
 */
export async function parseDocument(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const filename = path.basename(filePath);

  const supportedFormats = {
    '.pdf': 'PDF文档',
    '.txt': '文本文件',
    '.md': 'Markdown文档',
    '.docx': 'Word文档',
    '.xlsx': 'Excel表格',
    '.xls': 'Excel表格'
  };

  if (!supportedFormats[ext]) {
    return { content: `[${filename}] - 不支持的文件格式`, type: '未知格式' };
  }

  try {
    let content = '';

    switch (ext) {
      case '.pdf':
        content = await parsePDF(filePath);
        break;
      case '.txt':
      case '.md':
        content = fs.readFileSync(filePath, 'utf-8');
        break;
      case '.docx':
        const docxResult = await mammoth.extractRawText({ path: filePath });
        content = docxResult.value;
        break;
      case '.xlsx':
      case '.xls':
        content = await parseExcel(filePath);
        break;
      default:
        content = `[${filename}] - 暂不支持解析此格式`;
    }

    // 截断内容
    if (content.length > 10000) {
      content = content.substring(0, 10000) + '\n\n... [内容已截断]';
    }

    return {
      content: `\n\n【附件: ${filename} (${supportedFormats[ext]})】\n${content}`,
      type: supportedFormats[ext],
      filename
    };
  } catch (error) {
    console.error(`解析文件失败 ${filePath}:`, error.message);
    return { content: `\n\n【附件: ${filename}】- 解析失败: ${error.message}`, type: '解析失败', filename };
  }
}

async function parsePDF(filePath) {
  try {
    const parser = await getPdfParse();
    const dataBuffer = fs.readFileSync(filePath);
    const data = await parser(dataBuffer);
    return data.text;
  } catch (error) {
    return `[PDF解析失败: ${error.message}]`;
  }
}

async function parseExcel(filePath) {
  const workbook = XLSX.readFile(filePath);
  let content = '';
  
  workbook.SheetNames.forEach(sheetName => {
    const sheet = workbook.Sheets[sheetName];
    content += `[工作表: ${sheetName}]\n`;
    const jsonData = XLSX.utils.sheet_to_json(sheet, { header: 1 });
    
    jsonData.forEach(row => {
      if (row.length > 0) {
        content += row.join(' | ') + '\n';
      }
    });
    content += '\n';
  });
  
  return content;
}
