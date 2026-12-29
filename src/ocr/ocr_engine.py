import fitz  # PyMuPDF
import os
from PIL import Image
import numpy as np
from src.ocr.clean_ncert import clean_ncert_page_text

class OCREngine:
    def __init__(self, languages=['en', 'hi']):
        """
        Initialize the OCR engine with supported languages.
        Default languages: English, Hindi.
        Note: Urdu (ur) requires a separate reader as it's not compatible with Devnagari (hi) in EasyOCR.
        """
        self.languages = languages
        self.readers = {}
        print(f"OCR Engine configured for languages: {languages} (lazy EasyOCR)")

    def _get_reader(self, lang_tuple):
        """
        Returns a memoized EasyOCR reader instance for the given language combination.
        """
        if lang_tuple not in self.readers:
            try:
                import easyocr
                self.readers[lang_tuple] = easyocr.Reader(list(lang_tuple))
            except Exception as e:
                print(f"Warning: Could not initialize EasyOCR reader for {lang_tuple}: {e}")
                try:
                    import easyocr
                    if ('en',) not in self.readers:
                        self.readers[('en',)] = easyocr.Reader(['en'])
                    return self.readers[('en',)]
                except Exception:
                    return None
        return self.readers[lang_tuple]

    def extract_text_from_pdf(self, pdf_path):
        """
        Extract text from a PDF. If a page has minimal text, it uses OCR to supplement.
        """
        if not os.path.exists(pdf_path):
            raise FileNotFoundError(f"PDF not found: {pdf_path}")
            
        doc = fitz.open(pdf_path)
        output = []
        print(f"Processing {pdf_path} ({len(doc)} pages)...")

        for page_num in range(len(doc)):
            page = doc[page_num]
            raw_text = page.get_text("text").strip()
            text = clean_ncert_page_text(raw_text)
            
            # Hybrid Approach: If text is suspiciously short, try OCR if available
            if len(text) > 50:
                output.append({
                    "page_number": page_num + 1,
                    "content": text,
                    "type": "text"
                })
            else:
                reader = self._get_reader(tuple(self.languages))
                if reader is not None:
                    mat = fitz.Matrix(2, 2)
                    pix = page.get_pixmap(matrix=mat)
                    img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
                    ocr_results = reader.readtext(np.array(img), detail=0)
                    combined_content = text + "\n" + " ".join(ocr_results) if text else " ".join(ocr_results)
                    output.append({
                        "page_number": page_num + 1,
                        "content": combined_content.strip(),
                        "type": "ocr" if not text else "hybrid"
                    })
                else:
                    output.append({
                        "page_number": page_num + 1,
                        "content": text,
                        "type": "text"
                    })
                
            if (page_num + 1) % 5 == 0:
                print(f"  Processed {page_num + 1}/{len(doc)} pages...")

        doc.close()
        return output

    def extract_text_from_image(self, image_path):
        """
        Extract text from a single image file.
        """
        reader = self._get_reader(tuple(self.languages))
        if reader is None:
            return ""
        result = reader.readtext(image_path, detail=0)
        return " ".join(result)

if __name__ == "__main__":
    # Example usage
    # engine = OCREngine()
    # text = engine.extract_text_from_pdf("path/to/ncert_book.pdf")
    pass
