from pathlib import Path

from docx import Document
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public" / "documents"
BRANDING = PUBLIC / "branding"
ASH_LOGO = BRANDING / "ashtechpay-transparent.png"
YOO_LOGO = BRANDING / "yookpay-lime-transparent.png"
CONTRACT_SOURCE = Path("attached_assets/BIZCONNECTPAY_PROJET_DE_CONTRAT_DE_SERVICE_MARCHAND_V001_2026_1795414804070.docx")
DECLARATION_SOURCE = next(Path("attached_assets").glob("*HONNEUR*1795414804070.docx"))

LIME = "D9EF92"
LIME_PALE = "F3F8E6"
INK = "1F251A"
MUTED = "62695E"
WHITE = "FFFFFF"


def clear_paragraph(paragraph):
    for child in list(paragraph._p):
        if child.tag != qn("w:pPr"):
            paragraph._p.remove(child)


def paragraph_text(paragraph):
    return "".join(node.text or "" for node in paragraph._p.xpath(".//w:t"))


def replace_in_paragraph(paragraph, old, new):
    element = paragraph._p if hasattr(paragraph, "_p") else paragraph
    nodes = element.xpath(".//w:t")
    while True:
        text = "".join(node.text or "" for node in nodes)
        start = text.find(old)
        if start < 0:
            return
        end = start + len(old)
        spans, cursor = [], 0
        for node in nodes:
            value = node.text or ""
            spans.append((cursor, cursor + len(value)))
            cursor += len(value)
        first = next(i for i, (a, b) in enumerate(spans) if a <= start < b)
        last = next(i for i, (a, b) in enumerate(spans) if a < end <= b)
        first_offset = start - spans[first][0]
        last_offset = end - spans[last][0]
        if first == last:
            value = nodes[first].text or ""
            nodes[first].text = value[:first_offset] + new + value[last_offset:]
        else:
            first_value = nodes[first].text or ""
            last_value = nodes[last].text or ""
            nodes[first].text = first_value[:first_offset] + new
            for index in range(first + 1, last):
                nodes[index].text = ""
            nodes[last].text = last_value[last_offset:]


def all_story_parts(document):
    yield document.part
    for section in document.sections:
        for story in (
            section.header,
            section.first_page_header,
            section.even_page_header,
            section.footer,
            section.first_page_footer,
            section.even_page_footer,
        ):
            yield story.part


def all_paragraphs(document):
    seen = set()
    for part in all_story_parts(document):
        for element in part._element.xpath(".//w:p"):
            key = id(element)
            if key not in seen:
                seen.add(key)
                yield element, part


def set_paragraph_text(paragraph, text):
    runs = paragraph.runs
    if runs:
        runs[0].text = text
        for run in runs[1:]:
            run.text = ""
    else:
        paragraph.add_run(text)


def set_cell_text_clean(cell, text, line_two=None):
    paragraphs = cell.paragraphs
    first = paragraphs[0] if paragraphs else cell.add_paragraph()
    clear_paragraph(first)
    first.add_run(text)
    if line_two:
        first.add_run().add_break()
        first.add_run(line_two)
    for paragraph in paragraphs[1:]:
        clear_paragraph(paragraph)
        paragraph._p.getparent().remove(paragraph._p)


def replace_coverage_table(document):
    old_table = document.tables[1]
    coverage = {}
    country_names = {
        "Benin": "Bénin",
        "Côte D’Ivoire": "Côte d’Ivoire",
        "Guinée Conakry": "Guinée (Conakry)",
        "Guinée Bissau": "Guinée-Bissau",
        "Congo Brazzaville": "Congo (Brazzaville)",
        "Centrafrique": "République centrafricaine",
        "RDC": "République démocratique du Congo (RDC)",
    }
    for row in old_table.rows[1:]:
        country = " ".join(row.cells[0].text.split()).strip()
        if not country or country.upper().startswith("AFRIQUE "):
            continue
        operators = " ".join(row.cells[1].text.split()).strip().rstrip(",")
        operators = operators.replace("Airtel Africell", "Airtel, Africell")
        name = country_names.get(country, country)
        values = coverage.setdefault(name, [])
        for operator in (part.strip().strip(",") for part in operators.split(",")):
            if operator and operator not in values:
                values.append(operator)

    new_table = document.add_table(rows=len(coverage) + 1, cols=2)
    new_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    new_table.autofit = False
    new_table.columns[0].width = Inches(2.1)
    new_table.columns[1].width = Inches(4.2)
    new_table.cell(0, 0).text = "PAYS"
    new_table.cell(0, 1).text = "OPÉRATEURS"
    for row_index, (country, operators) in enumerate(coverage.items(), start=1):
        new_table.cell(row_index, 0).text = country
        new_table.cell(row_index, 1).text = ", ".join(operators)
    for row_index, row in enumerate(new_table.rows):
        for column_index, cell in enumerate(row.cells):
            cell.width = Inches(2.1 if column_index == 0 else 4.2)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            cell.paragraphs[0].paragraph_format.space_after = Pt(2)
            for run in cell.paragraphs[0].runs:
                run.font.name = "Arial"
                run.font.size = Pt(9)
                if row_index == 0:
                    run.bold = True
        if row_index == 0:
            for cell in row.cells:
                shade_cell(cell, LIME)
        elif row_index % 2 == 0:
            for cell in row.cells:
                shade_cell(cell, LIME_PALE)

    old_element = old_table._tbl
    old_element.addprevious(new_table._tbl)
    old_element.getparent().remove(old_element)


def set_run_color(paragraph, color, size=None, bold=None):
    for run in paragraph.runs:
        run.font.color.rgb = RGBColor.from_string(color)
        if size is not None:
            run.font.size = Pt(size)
        if bold is not None:
            run.bold = bold


def add_bottom_rule(paragraph, color=LIME, width="14"):
    p_pr = paragraph._p.get_or_add_pPr()
    borders = p_pr.find(qn("w:pBdr"))
    if borders is None:
        borders = OxmlElement("w:pBdr")
        p_pr.append(borders)
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), width)
    bottom.set(qn("w:space"), "5")
    bottom.set(qn("w:color"), color)
    borders.append(bottom)


def add_brand_lockup(paragraph, compact=False):
    clear_paragraph(paragraph)
    paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
    paragraph.paragraph_format.space_before = Pt(0)
    paragraph.paragraph_format.space_after = Pt(2)
    paragraph.paragraph_format.tab_stops.add_tab_stop(Inches(6.1 if not compact else 6.2), WD_TAB_ALIGNMENT.RIGHT)
    mark = paragraph.add_run()
    mark.add_picture(str(YOO_LOGO), width=Inches(0.34 if compact else 0.4))
    brand = paragraph.add_run("  YookPay")
    brand.bold = True
    brand.font.name = "Arial"
    brand.font.size = Pt(15 if not compact else 13)
    brand.font.color.rgb = RGBColor.from_string(INK)
    by = paragraph.add_run("  by AshTech")
    by.font.name = "Arial"
    by.font.size = Pt(8)
    by.font.color.rgb = RGBColor.from_string(MUTED)
    paragraph.add_run("\t")
    ash = paragraph.add_run()
    ash.add_picture(str(ASH_LOGO), width=Inches(1.45 if compact else 1.62))
    add_bottom_rule(paragraph)


def shade_cell(cell, color):
    tc_pr = cell._tc.get_or_add_tcPr()
    shading = tc_pr.find(qn("w:shd"))
    if shading is None:
        shading = OxmlElement("w:shd")
        tc_pr.append(shading)
    shading.set(qn("w:fill"), color)


def add_disclaimer(paragraph, text):
    set_paragraph_text(paragraph, text)
    paragraph.paragraph_format.space_before = Pt(4)
    paragraph.paragraph_format.space_after = Pt(9)
    paragraph.paragraph_format.left_indent = Inches(0.08)
    paragraph.paragraph_format.right_indent = Inches(0.08)
    for run in paragraph.runs:
        run.font.name = "Arial"
        run.font.size = Pt(8)
        run.font.italic = True
        run.font.color.rgb = RGBColor.from_string(MUTED)
    p_pr = paragraph._p.get_or_add_pPr()
    shading = OxmlElement("w:shd")
    shading.set(qn("w:fill"), LIME_PALE)
    p_pr.append(shading)


def add_contract_branding(document):
    # Replace old provider name and contact details in every body/table/header/footer paragraph.
    replacements = [
        ("AFRIBAPAY SAS", "YookPay, plateforme exploitée par ASHTECH SARL"),
        ("support.merchant@afribapay.com", "support@yookpay.com"),
        ("finance@afribapay.com", "support@ashtechpay.com"),
        ("support@afribapay.com", "support@yookpay.com"),
        ("jacques.temgo@afribapay.com", "a@ashtechpay.ashtechpay.com"),
        ("jean.amani@afribapay.com", "support@ashtechpay.com"),
        ("yookservice@ashtechpay.com", "support@yookpay.com"),
        ("info@ashtechpay.com", "support@ashtechpay.com"),
        ("assan@ashtechpay.com", "a@ashtechpay.ashtechpay.com"),
        ("AFRIBAPAY", "YookPay"),
        ("Afribapay", "YookPay"),
        ("AfribaPay", "YookPay"),
        ("+225 2150013593", "+237 683 67 78 72"),
        ("GUIFFO TEMGO Jacques", "M. MFOUAPON Alassa Assan"),
        ("Directeur Général", "Gérant"),
        ("Version de Janvier 2026", "Version YookPay — novembre 2026"),
        ("Fait à Douala le", "Fait à [ville], le"),
    ]
    for element, _part in all_paragraphs(document):
        for old, new in replacements:
            replace_in_paragraph(element, old, new)

    # Replace the former provider's legal identity with the company details supplied.
    for paragraph in document.paragraphs:
        text = paragraph.text
        normalized = " ".join(text.split())
        if "Bonamoussadi" in text and "immatriculée au Registre" in text:
            set_paragraph_text(
                paragraph,
                "La société ASHTECH SARL, société à responsabilité limitée de droit camerounais, "
                "dont le siège social est situé derrière le Lycée bilingue de Foumbot, Cameroun, "
                "immatriculée au Registre du Commerce et du Crédit Mobilier sous le numéro "
                "RC/FBOT/2026/B/06 du 18/02/2026 et identifiée sous le NIU M022618405800Y, "
                "représentée par son Gérant, M. MFOUAPON Alassa Assan, dûment habilité aux fins "
                "des présentes et de leurs suites, exploitant la plateforme de paiement YookPay."
            )
        if "La marque" in text and "YookPay" in text and "propriété" in text:
            set_paragraph_text(
                paragraph,
                "La plateforme et la marque commerciale « YookPay » sont exploitées par ASHTECH SARL. "
                "Le Marchand s’engage à ne pas supprimer la mention de la marque « YookPay » sur tout "
                "élément fourni ou mis à sa disposition dans le cadre des Services."
            )
        if text.startswith("YookPay est une société de traitement des paiements"):
            set_paragraph_text(
                paragraph,
                "YookPay est une plateforme de traitement des paiements exploitée par ASHTECH SARL. "
                "Elle fournit des services d’intégration technologique, de conseil et d’infrastructure "
                "de traitement des transactions aux particuliers, aux entreprises et aux autres "
                "organisations des secteurs où les Services sont proposés."
            )
        if text.startswith("«") and "YookPay" in text and "le Marchand" in text and "collectivement" in text:
            set_paragraph_text(
                paragraph,
                "« ASHTECH SARL (YookPay) » et « le Marchand » sont désignés individuellement comme "
                "une « Partie » et collectivement comme les « Parties »."
            )
        if "Ci-après dénommée" in text and "YookPay" in text:
            set_paragraph_text(paragraph, "Ci-après dénommée « ASHTECH SARL (YookPay) »;")
        if text.strip() == "(AP)":
            set_paragraph_text(paragraph, "(YP)")
        if text.startswith("YookPay conserve l’entière propriété"):
            set_paragraph_text(
                paragraph,
                "ASHTECH SARL conserve l’entière propriété des titres et droits de propriété "
                "attachés aux Services YookPay. Aucun de ces droits n’est transféré au Marchand "
                "au titre de la présente convention."
            )
        if text.strip() == "YookPay" and paragraph._p.xpath("following-sibling::w:p[1]/w:r/w:t"):
            set_paragraph_text(paragraph, "YookPay by AshTech")
        if "moins les frais convenus dans les Conditions tarifaires" in text:
            set_paragraph_text(
                paragraph,
                "L’inscription des fonds sur le Compte YookPay du Marchand est conditionnée à la réception effective des fonds collectés par ASHTECH SARL, conformément aux modalités de reversement convenues entre les Parties."
            )
        if "erreur dans le prélèvement de la commission" in text:
            set_paragraph_text(
                paragraph,
                "à une erreur dans le montant prélevé ou dans l’application des taxes par YookPay ;"
            )
        if normalized.startswith("Accéder à des tableaux de synthèse périodiques"):
            set_paragraph_text(
                paragraph,
                "Accéder à des tableaux de synthèse périodiques des transactions, reversements et prélèvements effectués."
            )
        if normalized.startswith("Toutes les commissions dues par le Marchand"):
            set_paragraph_text(
                paragraph,
                "Les mouvements relatifs aux paiements sont automatiquement enregistrés sur le Compte YookPay du Marchand."
            )
        if normalized == "9.1 Prix":
            set_paragraph_text(paragraph, "9.1 Pays, opérateurs et moyens d’encaissement")
        if normalized == "9.2 Révision des prix":
            set_paragraph_text(paragraph, "9.2 Évolution des services")
        if normalized == "Article 9 : CONDITIONS FINANCIÈRES":
            set_paragraph_text(paragraph, "Article 9 : SERVICES DE PAIEMENT")
        if normalized.startswith("Les services offerts dans le cadre des présentes sont facturés"):
            set_paragraph_text(
                paragraph,
                "Les pays et opérateurs Mobile Money disponibles sont indiqués à l’Annexe I. "
                "Le Marchand peut également encaisser par carte bancaire et en cryptomonnaies, "
                "selon l’activation de ces moyens sur son compte."
            )
        if normalized.startswith("Le prix des services peut faire l’objet d’une révision"):
            set_paragraph_text(
                paragraph,
                "La disponibilité des pays, opérateurs et moyens de paiement peut évoluer selon les accords opérateurs et l’activation des services pour le Marchand."
            )
        if normalized.startswith("Dans ce cas, les parties conviennent"):
            set_paragraph_text(
                paragraph,
                "Toute évolution des modalités commerciales applicables aux services fera l’objet d’un accord écrit entre les Parties avant son entrée en vigueur."
            )
        if normalized.startswith("Les frais de mise en place du virement"):
            set_paragraph_text(
                paragraph,
                "Les modalités de mise en place des virements et transferts sont convenues séparément par écrit entre les Parties avant le traitement de l’opération."
            )
        if normalized.startswith("Après constatation de l'effectif retour des fonds"):
            set_paragraph_text(
                paragraph,
                "Après constatation du retour effectif des fonds par les opérateurs, YookPay rembourse le Marchand en créditant son compte du montant correspondant à la transaction."
            )
        if normalized.startswith("Le montant du reversement est le montant total toutes taxes comprises"):
            set_paragraph_text(
                paragraph,
                "Le montant du reversement correspond au total des paiements intervenus sur le site marchand via le service de paiement en ligne, conformément aux modalités de reversement convenues entre les Parties."
            )
        if normalized.startswith("Le Marchand peut à tout moment") and "sans frais" in normalized:
            set_paragraph_text(
                paragraph,
                "Le Marchand peut à tout moment et moyennant le respect d’un préavis de trente (30) jours calendaires résilier la présente convention sans pénalité de résiliation. Il doit maintenir une provision suffisante pour assurer la bonne fin des Opérations de paiement en cours pendant le délai nécessaire à leur dénouement et le règlement des montants échus au titre des opérations déjà réalisées."
            )
        if normalized.startswith("YookPay se réserve le droit de modifier") and "Tarification" in normalized:
            set_paragraph_text(
                paragraph,
                "YookPay se réserve le droit de modifier la présente convention. En cas de modification, le Marchand en sera informé trente (30) jours calendaires avant l’entrée en vigueur. Il pourra être procédé à cette information préalable par tout moyen et notamment par voie de publication sur le Site Internet."
            )
        if "tous les frais, charges et/ou condamnations" in text:
            replace_in_paragraph(
                paragraph,
                "tous les frais, charges et/ou condamnations",
                "toutes les dépenses, charges et/ou condamnations",
            )
        if normalized.startswith("ANNEXE 1: CONDITIONS TARIFAIRES"):
            set_paragraph_text(paragraph, "ANNEXE I : PAYS ET OPÉRATEURS")
        if normalized == "Coûts connexes" or normalized.startswith("Pour chaque transaction effectuée et succès"):
            paragraph._p.getparent().remove(paragraph._p)
        if normalized == "2- Moments du prélèvement":
            paragraph._p.getparent().remove(paragraph._p)
        if normalized.startswith("Les tarifs ci-dessus sont facturés"):
            set_paragraph_text(
                paragraph,
                "Modes d’encaissement complémentaires : carte bancaire et cryptomonnaies (USDT sur TRC-20, BEP-20, ERC-20, Polygon, Solana et TON)."
            )
        if normalized.startswith("Le taux appliqué aux paiements est déduit directement"):
            paragraph._p.getparent().remove(paragraph._p)

    # Replace the priced table with a country/operator-only coverage list.
    replace_coverage_table(document)

    glossary = document.tables[0]
    for row in list(glossary.rows):
        label = " ".join(row.cells[0].text.split()).lower()
        if "conditions tarifaires" in label:
            row._tr.getparent().remove(row._tr)
        elif "moyens de paiement" in label:
            set_cell_text_clean(row.cells[1], "désignent les moyens proposés par YookPay, notamment Mobile Money, carte bancaire et cryptomonnaies, selon leur activation pour le Marchand.")

    # Add current operator contact details to Annex III without changing partner fields.
    contact_heading = next((p for p in document.paragraphs if p.text.strip().startswith("POUR YookPay")), None)
    partner_heading = next((p for p in document.paragraphs if p.text.strip() == "POUR LE PARTENAIRE:"), None)
    if contact_heading and partner_heading:
        contact_lines = [
            "ASHTECH SARL — YookPay · Siège : derrière le Lycée bilingue de Foumbot, Cameroun",
            "RCCM RC/FBOT/2026/B/06 du 18/02/2026 · NIU M022618405800Y · Tél. +237 683 677 872",
            "Site : ashtechpay.com · Back-office : bo-yookpay-bpanel.ashtechpay.com",
        ]
        ordered_paragraphs = list(document.paragraphs)
        start = next(i for i, p in enumerate(ordered_paragraphs) if p._p == contact_heading._p)
        end = next(i for i, p in enumerate(ordered_paragraphs) if p._p == partner_heading._p)
        for empty in ordered_paragraphs[start + 1 : end]:
            if not empty.text.strip() and not empty._p.xpath('.//w:br[@w:type="page"]'):
                empty._p.getparent().remove(empty._p)
        for line in contact_lines:
            contact_block = partner_heading.insert_paragraph_before(line)
            contact_block.paragraph_format.space_before = Pt(2)
            contact_block.paragraph_format.space_after = Pt(0)
            contact_block.paragraph_format.line_spacing = 1.0
            for run in contact_block.runs:
                run.font.size = Pt(8.5)
                run.font.color.rgb = RGBColor.from_string(INK)

    # The source model has long runs of empty paragraphs around its appendices.
    # Remove only blank spacing before the final annex so its signature block stays together.
    paragraphs = list(document.paragraphs)
    annex4 = next((p for p in paragraphs if p.text.strip().startswith("ANNEXE IV")), None)
    if annex4:
        annex_index = paragraphs.index(annex4)
        for empty in paragraphs[max(0, annex_index - 8) : annex_index]:
            if not empty.text.strip() and not empty._p.xpath('.//w:br[@w:type="page"]'):
                empty._p.getparent().remove(empty._p)
    paragraphs = list(document.paragraphs)
    final_role = max(
        (i for i, p in enumerate(paragraphs) if "Gérant" in p.text),
        default=None,
    )
    if final_role is not None:
        for empty in paragraphs[final_role + 1 :]:
            if not empty.text.strip() and not empty._p.xpath('.//w:br[@w:type="page"]'):
                empty._p.getparent().remove(empty._p)

    # Keep legacy commercial terms and rates intact; update only named contact fields.
    for table in document.tables:
        if len(table.rows) == 4 and len(table.columns) == 4 and "RESSOURCE" in table.cell(0, 0).text:
            contacts = [
                "support@yookpay.com",
                "support@ashtechpay.com",
                "a@ashtechpay.ashtechpay.com",
            ]
            for index, value in enumerate(contacts, start=1):
                contact_cell = table.cell(index, 3)
                set_cell_text_clean(contact_cell, value)
                if index == 3:
                    for run in contact_cell.paragraphs[0].runs:
                        run.font.size = Pt(10)
        if len(table.rows) == 5 and len(table.columns) == 3 and "PARAMÈTRES SLA" in table.cell(0, 1).text:
            for row in table.rows[1:]:
                set_cell_text_clean(
                    row.cells[0],
                    "E-mail : support@ashtechpay.com",
                    "Téléphone : +237 683 677 872",
                )

    # Update document metadata without adding extra cover copy to the source contract.
    document.core_properties.title = "Contrat de service marchand — YookPay by AshTech"
    document.core_properties.subject = "Modèle de contrat marchand ASHTECH SARL / YookPay"
    document.core_properties.author = "ASHTECH SARL — YookPay"
    title = next((p for p in document.paragraphs if p.text.strip() == "CONTRAT DE SERVICE MARCHAND"), None)
    if title:
        title.alignment = WD_ALIGN_PARAGRAPH.CENTER
        for run in title.runs:
            run.font.name = "Arial"
            run.font.size = Pt(20)
            run.bold = True
            run.font.color.rgb = RGBColor.from_string(INK)
    for paragraph in document.paragraphs:
        text = paragraph.text.strip()
        if text.lower().startswith(("article ", "article:", "annexe ", "annexe:", "prealable")):
            paragraph.paragraph_format.space_before = Pt(8)
            paragraph.paragraph_format.space_after = Pt(4)
            for run in paragraph.runs:
                run.bold = True
                run.font.color.rgb = RGBColor.from_string(INK)
                run.font.size = Pt(11)

    for table_index, table in enumerate(document.tables):
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        for row_index, row in enumerate(table.rows):
            is_header = table_index > 0 and row_index == 0
            is_region = table_index == 1 and any(
                "AFRIQUE DE" in cell.text.upper() for cell in row.cells
            )
            if is_header or is_region:
                for cell in row.cells:
                    shade_cell(cell, LIME)
                    for paragraph in cell.paragraphs:
                        for run in paragraph.runs:
                            run.bold = True
                            run.font.color.rgb = RGBColor.from_string(INK)
            elif table_index == 0 and row_index % 2 == 0:
                for cell in row.cells:
                    shade_cell(cell, LIME_PALE)

    # Replace the source document's fluorescent yellow marker highlights with YookPay lime.
    for element, _part in all_paragraphs(document):
        for run_element in element.xpath(".//w:r"):
            run_properties = run_element.find(qn("w:rPr"))
            if run_properties is None:
                continue
            highlight = run_properties.find(qn("w:highlight"))
            if highlight is not None:
                run_properties.remove(highlight)
                shading = run_properties.find(qn("w:shd"))
                if shading is None:
                    shading = OxmlElement("w:shd")
                    run_properties.append(shading)
                shading.set(qn("w:val"), "clear")
                shading.set(qn("w:fill"), LIME)

    # Give all contract header variants the dual-logo lockup and retain page fields.
    seen_parts = set()
    for section in document.sections:
        for header in (section.header, section.first_page_header, section.even_page_header):
            if header.part.partname in seen_parts:
                continue
            seen_parts.add(header.part.partname)
            candidates = list(header.paragraphs)
            target = next(
                (p for p in candidates if p._p.xpath(".//w:drawing") or "YookPay" in p.text),
                candidates[-1] if candidates else header.add_paragraph(),
            )
            add_brand_lockup(target, compact=True)

        for footer in (section.footer, section.first_page_footer, section.even_page_footer):
            for paragraph in footer.paragraphs:
                replace_in_paragraph(paragraph, "AFRIBAPAY", "YookPay")
                replace_in_paragraph(paragraph, "Version de Janvier 2026", "Version YookPay — novembre 2026")
                replace_in_paragraph(paragraph, "March 2024 version", "Version YookPay — novembre 2026")
                replace_in_paragraph(paragraph, "ParapheYookPay", "Paraphe YookPay")
                if "Paraphe" in paragraph.text and "YookPay" in paragraph.text:
                    for node in paragraph._p.xpath(".//w:t"):
                        if "YookPay" in (node.text or ""):
                            node.text = "\u00a0YookPay :"
                    for run in paragraph.runs:
                        run.font.name = "Arial"
                        run.font.size = Pt(8)
                        run.font.color.rgb = RGBColor.from_string(MUTED)
                if "Version YookPay" in paragraph.text:
                    for run in paragraph.runs:
                        run.font.name = "Arial"
                        run.font.size = Pt(8)
                        run.font.color.rgb = RGBColor.from_string(MUTED)


def set_cell_border(cell, color="D7DECB", size="6"):
    tc_pr = cell._tc.get_or_add_tcPr()
    borders = tc_pr.first_child_found_in("w:tcBorders")
    if borders is None:
        borders = OxmlElement("w:tcBorders")
        tc_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = "w:" + edge
        element = borders.find(qn(tag))
        if element is None:
            element = OxmlElement(tag)
            borders.append(element)
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), size)
        element.set(qn("w:color"), color)


def add_field_table(document):
    rows = [
        ("Nom et prénom du représentant légal", "Qualité / fonction"),
        ("Dénomination sociale du marchand", "Pays d’immatriculation"),
        ("Numéro RCCM / registre", "Numéro NIU / identifiant fiscal"),
    ]
    table = document.add_table(rows=len(rows), cols=2)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    table.columns[0].width = Inches(3.25)
    table.columns[1].width = Inches(3.25)
    for row_index, labels in enumerate(rows):
        for column_index, label in enumerate(labels):
            cell = table.cell(row_index, column_index)
            cell.width = Inches(3.25)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            shade_cell(cell, LIME_PALE if row_index % 2 == 0 else WHITE)
            set_cell_border(cell)
            paragraph = cell.paragraphs[0]
            paragraph.paragraph_format.space_before = Pt(4)
            paragraph.paragraph_format.space_after = Pt(12)
            run = paragraph.add_run(label + "\n")
            run.bold = True
            run.font.size = Pt(8)
            run.font.color.rgb = RGBColor.from_string(MUTED)
            line = paragraph.add_run("________________________________")
            line.font.size = Pt(9)
            line.font.color.rgb = RGBColor.from_string(INK)
    document.add_paragraph().paragraph_format.space_after = Pt(0)


def build_declaration():
    document = Document()
    section = document.sections[0]
    section.page_width = Inches(8.27)
    section.page_height = Inches(11.69)
    section.top_margin = Inches(0.82)
    section.bottom_margin = Inches(0.72)
    section.left_margin = Inches(0.8)
    section.right_margin = Inches(0.8)
    section.header_distance = Inches(0.28)
    section.footer_distance = Inches(0.32)

    normal = document.styles["Normal"]
    normal.font.name = "Arial"
    normal.font.size = Pt(10)
    normal.font.color.rgb = RGBColor.from_string(INK)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.12

    header = section.header
    add_brand_lockup(header.paragraphs[0], compact=False)
    title = document.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title.paragraph_format.space_before = Pt(8)
    title.paragraph_format.space_after = Pt(2)
    run = title.add_run("DÉCLARATION SUR L’HONNEUR")
    run.bold = True
    run.font.name = "Arial"
    run.font.size = Pt(18)
    run.font.color.rgb = RGBColor.from_string(INK)

    subtitle = document.add_paragraph("Dossier de vérification marchand · YookPay by AshTech")
    subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
    subtitle.paragraph_format.space_after = Pt(8)
    for run in subtitle.runs:
        run.font.size = Pt(9)
        run.font.color.rgb = RGBColor.from_string(MUTED)

    document.add_paragraph(
        "Je soussigné(e), agissant pour le compte du marchand identifié ci-dessous, déclare sur l’honneur :"
    )
    add_field_table(document)

    statements = [
        "M’engager à ne pas intégrer ni permettre l’enrôlement, directement ou indirectement, "
        "de sous-marchands exerçant des activités illégales ou des activités réglementées nécessitant "
        "un agrément préalable lorsqu’ils ne disposent pas de cet agrément.",
        "Reconnaître qu’il m’incombe de vérifier la nature des activités des sous-marchands que "
        "j’intègre à la plateforme YookPay, exploitée par ASHTECH SARL, ainsi que leur conformité "
        "aux lois et règlements en vigueur.",
        "En cas de non-conformité détectée, notamment en lien avec des activités non autorisées ou "
        "non agréées, reconnaître ma responsabilité pleine et entière et m’engager à assumer toutes les conséquences "
        "juridiques, financières ou administratives, y compris les éventuelles mises en demeure, sanctions, "
        "pénalités ou actions en justice, qui pourraient en découler à l’encontre d’ASHTECH SARL "
        "opérant la plateforme YookPay.",
    ]
    for statement in statements:
        paragraph = document.add_paragraph(style="Normal")
        paragraph.paragraph_format.left_indent = Inches(0.16)
        paragraph.paragraph_format.first_line_indent = Inches(-0.13)
        bullet = paragraph.add_run("•  ")
        bullet.bold = True
        bullet.font.color.rgb = RGBColor.from_string("647D2B")
        paragraph.add_run(statement)

    heading = document.add_paragraph()
    heading.paragraph_format.space_before = Pt(4)
    heading.paragraph_format.space_after = Pt(3)
    run = heading.add_run("ACTIVITÉS SOUMISES À AUTORISATION (LISTE NON EXHAUSTIVE)")
    run.bold = True
    run.font.size = Pt(10)
    run.font.color.rgb = RGBColor.from_string(INK)
    activities = document.add_table(rows=3, cols=2)
    activities.alignment = WD_TABLE_ALIGNMENT.CENTER
    activity_names = [
        "Paris en ligne",
        "Microcrédit",
        "Prêt en ligne",
        "Cryptomonnaies",
        "Jeux en ligne et casino",
        "ONG",
    ]
    for index, name in enumerate(activity_names):
        cell = activities.cell(index // 2, index % 2)
        shade_cell(cell, LIME_PALE if (index // 2) % 2 == 0 else WHITE)
        set_cell_border(cell)
        cell.paragraphs[0].paragraph_format.space_after = Pt(2)
        run = cell.paragraphs[0].add_run("•  " + name)
        run.font.size = Pt(9)

    closing = document.add_paragraph("Cette liste n’est pas exhaustive.")
    closing.paragraph_format.space_before = Pt(4)
    closing.paragraph_format.space_after = Pt(4)
    closing.runs[0].italic = True
    closing.runs[0].font.color.rgb = RGBColor.from_string(MUTED)
    document.add_paragraph("Fait pour servir et valoir ce que de droit.")
    location = document.add_paragraph("Fait à ______________________________, le ______ / ______ / __________")
    location.paragraph_format.space_after = Pt(5)

    signature = document.add_table(rows=1, cols=2)
    signature.alignment = WD_TABLE_ALIGNMENT.CENTER
    for cell, label in zip(
        signature.rows[0].cells,
        ("SIGNATURE DU REPRÉSENTANT LÉGAL", "CACHET DE L’ENTREPRISE"),
    ):
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP
        cell.height = Inches(0.9)
        shade_cell(cell, LIME_PALE)
        set_cell_border(cell, color=LIME)
        paragraph = cell.paragraphs[0]
        paragraph.paragraph_format.space_after = Pt(36)
        run = paragraph.add_run(label + "\n\n")
        run.bold = True
        run.font.size = Pt(8)
        run.font.color.rgb = RGBColor.from_string(INK)
        run = paragraph.add_run("Nom et qualité : __________________________")
        run.font.size = Pt(8)

    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    footer.paragraph_format.space_before = Pt(4)
    footer.paragraph_format.space_after = Pt(0)
    footer.add_run(
        "ASHTECH SARL · Foumbot, Cameroun · RCCM RC/FBOT/2026/B/06 · NIU M022618405800Y\n"
        "support@yookpay.com · support@ashtechpay.com · "
        "a@ashtechpay.ashtechpay.com · +237 683 677 872\n"
        "ashtechpay.com · bo-yookpay-bpanel.ashtechpay.com"
    ).font.size = Pt(7)
    document.core_properties.title = "Déclaration sur l’honneur — YookPay by AshTech"
    document.core_properties.subject = "Attestation KYB marchand ASHTECH SARL / YookPay"
    document.core_properties.author = "ASHTECH SARL — YookPay"
    output = PUBLIC / "declaration-sur-honneur-yookpay.docx"
    document.save(output)
    return output


def main():
    PUBLIC.mkdir(parents=True, exist_ok=True)
    contract = Document(CONTRACT_SOURCE)
    add_contract_branding(contract)
    contract_output = PUBLIC / "contrat-service-marchand-yookpay.docx"
    contract.save(contract_output)
    declaration_output = build_declaration()
    print(f"Created {contract_output}")
    print(f"Created {declaration_output}")


if __name__ == "__main__":
    main()
