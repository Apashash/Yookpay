from pathlib import Path

from docx import Document
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[3]
YOO_LOGO = ROOT / "artifacts/yookpay/public/documents/branding/yookpay-lime-transparent.png"
ASH_LOGO = ROOT / "artifacts/yookpay/public/documents/branding/ashtechpay-transparent.png"
OUTPUT = ROOT / "Procuration_administrative_PayDuna_ASHTECH_SARL.docx"

INK = "20261B"
MUTED = "62695E"
LIME = "D9EF92"
PALE = "F3F8E6"
LINE = "DDE2D5"


def set_cell_shading(cell, color):
    properties = cell._tc.get_or_add_tcPr()
    shading = properties.find(qn("w:shd"))
    if shading is None:
        shading = OxmlElement("w:shd")
        properties.append(shading)
    shading.set(qn("w:fill"), color)


def set_cell_border(cell, color=LINE):
    properties = cell._tc.get_or_add_tcPr()
    borders = properties.find(qn("w:tcBorders"))
    if borders is None:
        borders = OxmlElement("w:tcBorders")
        properties.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        element = borders.find(qn(f"w:{edge}"))
        if element is None:
            element = OxmlElement(f"w:{edge}")
            borders.append(element)
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), "5")
        element.set(qn("w:color"), color)


def add_header(section):
    paragraph = section.header.paragraphs[0]
    paragraph.paragraph_format.space_after = Pt(4)
    paragraph.paragraph_format.tab_stops.add_tab_stop(Inches(6.15), WD_TAB_ALIGNMENT.RIGHT)
    paragraph.add_run().add_picture(str(YOO_LOGO), width=Inches(0.32))
    brand = paragraph.add_run("  YookPay")
    brand.bold = True
    brand.font.name = "Arial"
    brand.font.size = Pt(13)
    brand.font.color.rgb = RGBColor.from_string(INK)
    by = paragraph.add_run("  by AshTech\t")
    by.font.name = "Arial"
    by.font.size = Pt(8)
    by.font.color.rgb = RGBColor.from_string(MUTED)
    paragraph.add_run().add_picture(str(ASH_LOGO), width=Inches(1.35))
    properties = paragraph._p.get_or_add_pPr()
    borders = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), "10")
    bottom.set(qn("w:space"), "5")
    bottom.set(qn("w:color"), LIME)
    borders.append(bottom)
    properties.append(borders)


def add_labeled_paragraph(document, label, value):
    paragraph = document.add_paragraph()
    paragraph.paragraph_format.space_after = Pt(4)
    run = paragraph.add_run(label)
    run.bold = True
    run.font.color.rgb = RGBColor.from_string(INK)
    paragraph.add_run(value)
    return paragraph


def add_bullet(document, text):
    paragraph = document.add_paragraph(style="List Bullet")
    paragraph.paragraph_format.left_indent = Inches(0.22)
    paragraph.paragraph_format.first_line_indent = Inches(-0.14)
    paragraph.paragraph_format.space_after = Pt(2)
    paragraph.add_run(text)
    return paragraph


def build_document():
    document = Document()
    section = document.sections[0]
    section.page_width = Inches(8.27)
    section.page_height = Inches(11.69)
    section.top_margin = Inches(0.85)
    section.bottom_margin = Inches(0.62)
    section.left_margin = Inches(0.72)
    section.right_margin = Inches(0.72)
    section.header_distance = Inches(0.28)
    section.footer_distance = Inches(0.25)

    normal = document.styles["Normal"]
    normal.font.name = "Arial"
    normal.font.size = Pt(9.4)
    normal.font.color.rgb = RGBColor.from_string(INK)
    normal.paragraph_format.space_after = Pt(4)
    normal.paragraph_format.line_spacing = 1.04

    add_header(section)

    title = document.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title.paragraph_format.space_before = Pt(5)
    title.paragraph_format.space_after = Pt(2)
    title_run = title.add_run("PROCURATION À TITRE ADMINISTRATIF")
    title_run.bold = True
    title_run.font.name = "Arial"
    title_run.font.size = Pt(16)
    title_run.font.color.rgb = RGBColor.from_string(INK)

    subtitle = document.add_paragraph()
    subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
    subtitle.paragraph_format.space_after = Pt(9)
    subtitle_run = subtitle.add_run("Représentation d’ASHTECH SARL auprès de PayDuna")
    subtitle_run.font.size = Pt(9)
    subtitle_run.font.color.rgb = RGBColor.from_string(MUTED)

    paragraph = document.add_paragraph()
    paragraph.paragraph_format.space_after = Pt(6)
    intro = paragraph.add_run("Je soussigné, ")
    intro.bold = False
    name = paragraph.add_run("M. MFOUAPON Alassa Assan")
    name.bold = True
    paragraph.add_run(
        ", agissant en qualité de Gérant et représentant légal de la société "
        "ASHTECH SARL, société à responsabilité limitée de droit camerounais, "
        "dont le siège est situé derrière le Lycée bilingue de Foumbot, Cameroun, "
        "immatriculée au RCCM sous le numéro RC/FBOT/2026/B/06 du 18/02/2026 "
        "et identifiée sous le NIU M022618405800Y, ci-après « le Mandant »,"
    )

    add_labeled_paragraph(
        document,
        "donne procuration à : ",
        "Mme/M. ________________________________________________________________,",
    )
    add_labeled_paragraph(
        document,
        "Pièce d’identité : ",
        "type __________________________ n° ____________________________________,",
    )
    add_labeled_paragraph(
        document,
        "Adresse : ",
        "______________________________________________________________________, résidant au Togo, ci-après « le Mandataire »,",
    )
    paragraph = document.add_paragraph(
        "afin de représenter ASHTECH SARL auprès de PayDuna exclusivement pour les démarches administratives suivantes :"
    )
    paragraph.paragraph_format.space_before = Pt(1)
    paragraph.paragraph_format.space_after = Pt(2)
    for item in (
        "transmettre les pièces et informations de vérification de l’entreprise fournies ou validées par ASHTECH SARL ;",
        "recevoir et transmettre les demandes de compléments administratifs liées au dossier ;",
        "échanger avec l’assistance de PayDuna et suivre l’état d’avancement de la vérification.",
    ):
        add_bullet(document, item)

    scope = document.add_paragraph()
    scope.paragraph_format.space_before = Pt(3)
    scope.paragraph_format.space_after = Pt(4)
    scope_label = scope.add_run("Limites du mandat. ")
    scope_label.bold = True
    scope.add_run(
        "Le Mandataire ne peut ni accéder aux fonds ou initier des paiements, ni ouvrir ou transférer un compte, "
        "ni accepter ou modifier un contrat ou des conditions commerciales au nom du Mandant. "
        "Cette procuration n’autorise pas l’utilisation de la vérification, du compte ou du statut d’approbation "
        "du Mandataire pour représenter ASHTECH SARL comme une entreprise togolaise, ni à contourner les règles "
        "de vérification territoriale de PayDuna. Toute activation reste soumise à l’approbation propre d’ASHTECH SARL par PayDuna."
    )

    duration = document.add_paragraph()
    duration.paragraph_format.space_after = Pt(6)
    duration_label = duration.add_run("Durée. ")
    duration_label.bold = True
    duration.add_run(
        "La présente procuration prend effet à sa signature et reste valable jusqu’au ____ / ____ / ______, "
        "sauf révocation écrite préalable par le Mandant. Elle ne peut être déléguée à un tiers."
    )

    place = document.add_paragraph()
    place.paragraph_format.space_before = Pt(2)
    place.paragraph_format.space_after = Pt(6)
    place.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    place.add_run("Fait à ______________________________, le ____ / ____ / ______")

    signatures = document.add_table(rows=1, cols=2)
    signatures.autofit = False
    signatures.columns[0].width = Inches(3.4)
    signatures.columns[1].width = Inches(3.4)
    for index, (cell, label) in enumerate(
        zip(signatures.rows[0].cells, ("LE MANDANT — ASHTECH SARL", "LE MANDATAIRE"))
    ):
        cell.width = Inches(3.4)
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP
        set_cell_shading(cell, PALE if index == 0 else "FFFFFF")
        set_cell_border(cell)
        paragraph = cell.paragraphs[0]
        paragraph.paragraph_format.space_after = Pt(26)
        label_run = paragraph.add_run(label)
        label_run.bold = True
        label_run.font.size = Pt(8.5)
        paragraph.add_run("\n\nSignature et cachet de l’entreprise" if index == 0 else "\n\nSignature précédée de « lu et accepté »")
        for run in paragraph.runs:
            run.font.name = "Arial"
            run.font.size = Pt(8.5)

    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    footer.paragraph_format.space_before = Pt(2)
    footer.paragraph_format.space_after = Pt(0)
    footer_run = footer.add_run(
        "ASHTECH SARL · +237 683 677 872 · support@ashtechpay.com · ashtechpay.com"
    )
    footer_run.font.name = "Arial"
    footer_run.font.size = Pt(7)
    footer_run.font.color.rgb = RGBColor.from_string(MUTED)

    document.core_properties.title = "Procuration administrative PayDuna — ASHTECH SARL"
    document.core_properties.subject = "Mandat administratif limité"
    document.core_properties.author = "ASHTECH SARL — YookPay"
    document.save(OUTPUT)
    print(OUTPUT)


if __name__ == "__main__":
    build_document()
