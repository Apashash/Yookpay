from pathlib import Path

import fitz


source = Path(
    "attached_assets/Integration_of_Smobilpay_Third_Party_API_User_Acceptance_Test-_1794472842308.pdf"
)
output_dir = Path(".agents/outputs")
output_dir.mkdir(parents=True, exist_ok=True)

document = fitz.open(source)
print(f"Pages: {document.page_count}")

for page_index, page in enumerate(document):
    image = page.get_pixmap(matrix=fitz.Matrix(0.8, 0.8), alpha=False)
    output_path = output_dir / f"maviance_uat_page_{page_index + 1}.png"
    image.save(output_path)
    print(f"{output_path}: {image.width}x{image.height}")
