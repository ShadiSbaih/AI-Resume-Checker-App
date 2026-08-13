const pdfParseModule = require("pdf-parse");
const ApiError = require("../utils/ApiError");

async function extractText(buffer) {
  try {
    let text = "";
    let numPages = null;
    
    if (typeof pdfParseModule === "function") {
      const result = await pdfParseModule(buffer);
      text = (result.text || "").trim();
      numPages = result.numpages || null;
    } else if (pdfParseModule && pdfParseModule.PDFParse) {
      const parser = new pdfParseModule.PDFParse({ data: buffer });
      const result = await parser.getText();
      text = (result.text || "").trim();
      numPages = result.total || (result.pages ? result.pages.length : null);
    } else if (pdfParseModule && typeof pdfParseModule.default === "function") {
      const result = await pdfParseModule.default(buffer);
      text = (result.text || "").trim();
      numPages = result.numpages || null;
    } else {
      throw new Error("Unsupported pdf-parse module format");
    }

    if (!text || text.length < 50) {
      throw ApiError.badRequest(
        "Could not extract readable text - is this a scanned/image-only PDF?"
      );
    }

    return {
      text,
      meta: {
        numPages,
      },
    };
  } catch (err) {
    if (err.isOperational) throw err;
    throw ApiError.badRequest("Failed to parse PDF: " + err.message);
  }
}

module.exports = { extractText };
