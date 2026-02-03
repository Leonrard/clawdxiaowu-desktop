import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pdf from 'pdf-parse';
import mammoth from 'mammoth';
import XLSX from 'xlsx';
import PDFParser from 'pdf2json';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * 文档解析器 - 支持 PDF、TXT、MD、DOCX、PPT、XLSX 等格式
 */
class DocumentParser {
  constructor() {
    this.supportedFormats = {
      '.pdf': 'PDF文档',
      '.txt': '文本文件',
      '.md': 'Markdown文档',
      '.docx': 'Word文档',
      '.pptx': 'PowerPoint文档',
      '.xlsx': 'Excel表格',
      '.xls': 'Excel表格'
    };
  }

  /**
   * 解析文档
   * @param {string} filePath - 文件路径
   * @returns {Promise<{content: string, type: string, filename: string}>}
   */
  async parse(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const filename = path.basename(filePath);

    if (!this.supportedFormats[ext]) {
      throw new Error(`不支持的文件格式: ${ext}`);
    }

    try {
      let content = '';

      switch (ext) {
        case '.pdf':
          content = await this.parsePDF(filePath);
          break;
        case '.txt':
        case '.md':
          content = await this.parseText(filePath);
          break;
        case '.docx':
          content = await this.parseDocx(filePath);
          break;
        case '.xlsx':
        case '.xls':
          content = await this.parseExcel(filePath);
          break;
        case '.pptx':
          content = await this.parsePptx(filePath);
          break;
        default:
          throw new Error(`暂不支持 ${ext} 格式`);
      }

      return {
        content,
        type: this.supportedFormats[ext],
        filename
      };
    } catch (error) {
      console.error(`解析文件失败 ${filePath}:`, error.message);
      throw error;
    }
  }

  /**
   * 解析 PDF
   */
  async parsePDF(filePath) {
    try {
      const dataBuffer = fs.readFileSync(filePath);
      const data = await pdf(dataBuffer);
      return this.truncateContent(data.text, 15000);
    } catch (error) {
      // 如果 pdf-parse 失败，尝试使用 pdf2json
      return await this.parsePDFWithPdf2json(filePath);
    }
  }

  /**
   * 使用 pdf2json 解析 PDF（备用方案）
   */
  async parsePDFWithPdf2json(filePath) {
    return new Promise((resolve, reject) => {
      try {
        const pdfParser = new PDFParser(this, 1);
        
        pdfParser.on('pdfParser_dataError', (err) => {
          reject(err);
        });
        
        pdfParser.on('pdfParser_dataReady', (pdfData) => {
          let text = '';
          pdfData.Pages.forEach(page => {
            page.Texts.forEach(textItem => {
              text += textItem.R.reduce((acc, item) => acc + item.T, '') + ' ';
            });
            text += '\n';
          });
          resolve(this.truncateContent(text, 15000));
        });
        
        pdfParser.loadPDF(filePath);
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * 解析文本文件
   */
  async parseText(filePath) {
    const content = fs.readFileSync(filePath, 'utf-8');
    return this.truncateContent(content, 15000);
  }

  /**
   * 解析 Word 文档
   */
  async parseDocx(filePath) {
    const result = await mammoth.extractRawText({ path: filePath });
    return this.truncateContent(result.value, 15000);
  }

  /**
   * 解析 Excel 表格
   */
  async parseExcel(filePath) {
    const workbook = XLSX.readFile(filePath);
    let content = '';
    
    workbook.SheetNames.forEach(sheetName => {
      const sheet = workbook.Sheets[sheetName];
      content += `【工作表: ${sheetName}】\n`;
      const jsonData = XLSX.utils.sheet_to_json(sheet, { header: 1 });
      
      jsonData.forEach(row => {
        if (row.length > 0) {
          content += row.join(' | ') + '\n';
        }
      });
      content += '\n';
    });
    
    return this.truncateContent(content, 15000);
  }

  /**
   * 解析 PPT（提取文本）
   */
  async parsePptx(filePath) {
    // PPTX 解析比较复杂，这里提供一个简化版本
    // 实际使用时可能需要专门的 PPT 解析库
    const content = `[PowerPoint 文档: ${path.basename(filePath)}]\n\n注意: PPT文件的完整解析需要额外的库支持。当前已记录文件引用，完整内容预览功能开发中。`;
    return content;
  }

  /**
   * 截断内容，避免超出模型限制
   */
  truncateContent(content, maxLength = 15000) {
    if (content.length <= maxLength) {
      return content;
    }
    return content.substring(0, maxLength) + '\n\n... [内容已截断]';
  }
}

export default new DocumentParser();
