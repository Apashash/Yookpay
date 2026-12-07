from docx import Document
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Inches, Pt, RGBColor

output = "artifacts/yookpay/public/documents/declaration-sur-honneur-yookpay.docx"
doc = Document()
section = doc.sections[0]
section.page_width = Inches(8.27)
section.page_height = Inches(11.69)
section.top_margin = Inches(0.65)
section.bottom_margin = Inches(0.65)
section.left_margin = Inches(0.8)
section.right_margin = Inches(0.8)

normal = doc.styles["Normal"]
normal.font.name = "Arial"
normal.font.size = Pt(10)
normal.font.color.rgb = RGBColor(32, 37, 29)
normal.paragraph_format.space_after = Pt(5)

brand = doc.add_paragraph()
brand.alignment = WD_ALIGN_PARAGRAPH.LEFT
run = brand.add_run("YookPay")
run.bold = True
run.font.size = Pt(17)
run.font.color.rgb = RGBColor(57, 76, 28)

title = doc.add_paragraph()
title.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = title.add_run("DÉCLARATION SUR L’HONNEUR")
run.bold = True
run.font.size = Pt(18)
title.paragraph_format.space_before = Pt(10)

subtitle = doc.add_paragraph("Vérification de l’entreprise — dossier KYB")
subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
subtitle.runs[0].font.color.rgb = RGBColor(105, 112, 100)

notice = doc.add_paragraph(
    "Modèle administratif général à compléter selon les exigences applicables dans votre pays. "
    "Ce document ne constitue pas un avis juridique."
)
notice.paragraph_format.space_before = Pt(8)
notice.paragraph_format.space_after = Pt(12)
notice.runs[0].italic = True
notice.runs[0].font.size = Pt(8)
notice.runs[0].font.color.rgb = RGBColor(96, 103, 90)

def heading(text):
    paragraph = doc.add_paragraph()
    paragraph.paragraph_format.space_before = Pt(8)
    paragraph.paragraph_format.space_after = Pt(4)
    run = paragraph.add_run(text.upper())
    run.bold = True
    run.font.size = Pt(10)
    run.font.color.rgb = RGBColor(70, 85, 46)

def fields(rows):
    table = doc.add_table(rows=len(rows), cols=2)
    table.autofit = False
    table.columns[0].width = Inches(3.25)
    table.columns[1].width = Inches(3.25)
    for index, row in enumerate(rows):
        for col_index, label in enumerate(row):
            cell = table.cell(index, col_index)
            cell.width = Inches(3.25)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.BOTTOM
            paragraph = cell.paragraphs[0]
            paragraph.paragraph_format.space_before = Pt(5)
            paragraph.paragraph_format.space_after = Pt(4)
            paragraph.add_run(f"{label} :  __________________________________").font.size = Pt(9)
    doc.add_paragraph().paragraph_format.space_after = Pt(0)

heading("Lieu et date")
fields([("Fait à", "Le (jour / mois / année)")])

heading("Entreprise et représentant")
fields([
    ("Dénomination sociale", "Nom commercial"),
    ("Forme juridique", "Pays d’immatriculation"),
    ("Numéro RCCM / registre", "Numéro NIU / identifiant fiscal"),
    ("Adresse du siège social", "Nom complet du représentant"),
    ("Fonction dans l’entreprise", "Téléphone ou adresse e-mail"),
])

heading("Déclaration")
doc.add_paragraph(
    "Je soussigné(e), agissant en qualité de représentant(e) de l’entreprise désignée ci-dessus, "
    "déclare sur l’honneur que les renseignements et les documents transmis à YookPay pour la "
    "vérification de l’entreprise sont, à ma connaissance, exacts, complets et authentiques. "
    "Je confirme être habilité(e) à effectuer cette démarche au nom de l’entreprise et m’engage "
    "à signaler toute modification importante des informations communiquées."
)
doc.add_paragraph("________________________________________________________________________________")
doc.add_paragraph("________________________________________________________________________________")

signatures = doc.add_table(rows=1, cols=2)
signatures.autofit = False
for cell, label in zip(signatures.rows[0].cells, [
    "SIGNATURE DU/DE LA REPRÉSENTANT(E)\n\n\n\nSigner à la main après impression.",
    "CACHET DE L’ENTREPRISE\n\n\n\nApposer le cachet officiel de l’entreprise.",
]):
    cell.width = Inches(3.25)
    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP
    paragraph = cell.paragraphs[0]
    paragraph.paragraph_format.space_before = Pt(8)
    paragraph.paragraph_format.space_after = Pt(8)
    run = paragraph.add_run(label)
    run.font.size = Pt(9)
    if label.startswith("SIGNATURE"):
        run.bold = True

footer = section.footer.paragraphs[0]
footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
footer.add_run(
    "YookPay · support@yookpay.com · support@ashtechpay.com · "
    "a@ashtechpay.ashtechpay.com · "
    "À remplir, signer et cacheter"
).font.size = Pt(8)

doc.save(output)
