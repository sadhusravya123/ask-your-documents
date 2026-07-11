import fs from 'fs';
import pdfParse from 'pdf-parse';

export const parseDocument = async (filePath, mimetype) => {
  try {
    let text = '';
    
    if (mimetype === 'application/pdf') {
      const dataBuffer = fs.readFileSync(filePath);
      const data = await pdfParse(dataBuffer);
      text = data.text;
    } else if (mimetype === 'text/plain') {
      text = fs.readFileSync(filePath, 'utf8');
    } else {
      throw new Error('Unsupported file type');
    }
    
    return text;
  } catch (error) {
    console.error('Error parsing document:', error);
    throw error;
  }
};
