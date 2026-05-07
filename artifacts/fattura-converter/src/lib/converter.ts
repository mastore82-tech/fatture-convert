export interface ConversionResult {
  xml: string;
  filename: string;
  invoiceNumber: string;
  date: string;
  customerName: string;
  totalNet: string;
  totalVat: string;
  totalGross: string;
  lineCount: number;
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function round2(n: number): string {
  return n.toFixed(2);
}

function round5(n: number): string {
  return n.toFixed(5);
}

function getText(el: Element, tag: string): string {
  return el.querySelector(tag)?.textContent?.trim() ?? "";
}

function convertDocument(
  document: Element,
  company: Element,
  progressivo: string
): ConversionResult {
  // === Cedente (fornitore) ===
  const companyName = getText(company, "Name");
  const companyAddress = getText(company, "Address");
  const companyPostcode = getText(company, "Postcode");
  const companyCity = getText(company, "City");
  const companyProvince = getText(company, "Province");
  const companyVat = getText(company, "VatCode").replace(/\s/g, "");
  const companyFiscal = getText(company, "FiscalCode").replace(/\s/g, "");
  const companyTel = getText(company, "Tel");
  const companyEmail = getText(company, "Email");

  // === Cessionario (cliente) ===
  const customerName = getText(document, "CustomerName");
  const customerAddress = getText(document, "CustomerAddress");
  const customerPostcode = getText(document, "CustomerPostcode");
  const customerCity = getText(document, "CustomerCity");
  const customerProvince = getText(document, "CustomerProvince");
  const customerCountry = getText(document, "CustomerCountry") || "IT";
  const customerFiscal = getText(document, "CustomerFiscalCode").replace(/\s/g, "");
  const customerVat = getText(document, "CustomerVatCode").replace(/\s/g, "");
  const customerDestCode = getText(document, "CustomerEInvoiceDestCode").replace(/\s/g, "") || "0000000";
  const customerPec = getText(document, "CustomerPec");

  // === Dati documento ===
  const docType = getText(document, "DocumentType");
  const docDate = getText(document, "Date");
  const docNumber = getText(document, "Number");
  const docNumbering = getText(document, "Numbering");
  const fullNumber = docNumbering ? `${docNumber}${docNumbering}` : docNumber;
  const internalComment = getText(document, "InternalComment");

  const totalWithoutTax = parseFloat(getText(document, "TotalWithoutTax") || "0");
  const vatAmount = parseFloat(getText(document, "VatAmount") || "0");
  const totalGross = parseFloat(getText(document, "Total") || "0");

  const pricesIncludeVat = getText(document, "PricesIncludeVat").toLowerCase() === "true";

  // === Pagamento ===
  const paymentName = getText(document, "PaymentName").toLowerCase();
  let modalitaPagamento = "MP05"; // bonifico come default
  if (paymentName.includes("contant")) modalitaPagamento = "MP01";
  else if (paymentName.includes("assegno")) modalitaPagamento = "MP02";
  else if (paymentName.includes("rid") || paymentName.includes("sdd")) modalitaPagamento = "MP19";
  else if (paymentName.includes("carta") || paymentName.includes("bancomat")) modalitaPagamento = "MP08";

  const payments = document.querySelectorAll("Payment");
  const paymentDate = payments.length > 0 ? getText(payments[0] as Element, "Date") : docDate;
  const paymentAmount = totalGross.toFixed(2);

  // === Righe ===
  const rows = document.querySelectorAll("Row");

  interface VatGroup {
    aliquota: number;
    imponibile: number;
    imposta: number;
  }
  const vatGroups: Record<number, VatGroup> = {};

  interface LineItem {
    num: number;
    code: string;
    description: string;
    qty: number;
    um: string;
    unitNetPrice: number;
    lineNetTotal: number;
    vatPerc: number;
  }
  const lineItems: LineItem[] = [];

  let lineNum = 0;
  rows.forEach((row) => {
    lineNum++;
    const code = getText(row as Element, "Code");
    const description = getText(row as Element, "Description");
    const qty = parseFloat(getText(row as Element, "Qty") || "1");
    const um = getText(row as Element, "Um");
    const priceRaw = parseFloat(getText(row as Element, "Price") || "0");
    const totalRaw = parseFloat(getText(row as Element, "Total") || "0");
    const vatCodeEl = row.querySelector("VatCode");
    const vatPerc = parseFloat(vatCodeEl?.getAttribute("Perc") ?? "22");
    const vatClass = vatCodeEl?.getAttribute("Class") ?? "Imponibile";

    let unitNetPrice: number;
    let lineNetTotal: number;

    if (vatClass === "Imponibile") {
      if (pricesIncludeVat) {
        unitNetPrice = priceRaw / (1 + vatPerc / 100);
        lineNetTotal = totalRaw / (1 + vatPerc / 100);
      } else {
        unitNetPrice = priceRaw;
        lineNetTotal = totalRaw;
      }

      if (!vatGroups[vatPerc]) {
        vatGroups[vatPerc] = { aliquota: vatPerc, imponibile: 0, imposta: 0 };
      }
      vatGroups[vatPerc].imponibile += lineNetTotal;
    } else {
      unitNetPrice = pricesIncludeVat ? priceRaw / (1 + vatPerc / 100) : priceRaw;
      lineNetTotal = pricesIncludeVat ? totalRaw / (1 + vatPerc / 100) : totalRaw;
    }

    lineItems.push({
      num: lineNum,
      code,
      description: description.replace(/°/g, " "),
      qty,
      um,
      unitNetPrice,
      lineNetTotal,
      vatPerc,
    });
  });

  // Compute imposta per group
  const vatGroupKeys = Object.keys(vatGroups).map(Number);
  if (vatGroupKeys.length === 1) {
    const k = vatGroupKeys[0];
    vatGroups[k].imponibile = totalWithoutTax;
    vatGroups[k].imposta = vatAmount;
  } else {
    vatGroupKeys.forEach((k) => {
      vatGroups[k].imposta = Math.round(vatGroups[k].imponibile * (k / 100) * 100) / 100;
    });
  }

  // Determine TipoDocumento
  let tipoDocumento = "TD01";
  if (docType === "NC" || docType === "N") tipoDocumento = "TD04";
  else if (docType === "ND") tipoDocumento = "TD05";

  const hasCodiceDestinatario = customerDestCode && customerDestCode !== "0000000";
  const vatForFilename = companyVat || companyFiscal;

  let linesXml = "";
  lineItems.forEach((item) => {
    linesXml += `
      <DettaglioLinee>
        <NumeroLinea>${item.num}</NumeroLinea>
        ${item.code ? `<CodiceArticolo><CodiceTipo>Cod. art.</CodiceTipo><CodiceValore>${esc(item.code)}</CodiceValore></CodiceArticolo>` : ""}
        <Descrizione>${esc(item.description) || "Articolo"}</Descrizione>
        <Quantita>${item.qty.toFixed(2)}</Quantita>
        <UnitaMisura>${esc(item.um)}</UnitaMisura>
        <PrezzoUnitario>${round5(item.unitNetPrice)}</PrezzoUnitario>
        <PrezzoTotale>${round2(item.lineNetTotal)}</PrezzoTotale>
        <AliquotaIVA>${item.vatPerc.toFixed(2)}</AliquotaIVA>
      </DettaglioLinee>`;
  });

  let riepilogoXml = "";
  vatGroupKeys.forEach((k) => {
    const g = vatGroups[k];
    riepilogoXml += `
      <DatiRiepilogo>
        <AliquotaIVA>${g.aliquota.toFixed(2)}</AliquotaIVA>
        <ImponibileImporto>${round2(g.imponibile)}</ImponibileImporto>
        <Imposta>${round2(g.imposta)}</Imposta>
        <EsigibilitaIVA>I</EsigibilitaIVA>
      </DatiRiepilogo>`;
  });

  const contattiXml =
    companyTel || companyEmail
      ? `
      <Contatti>
        ${companyTel ? `<Telefono>${esc(companyTel)}</Telefono>` : ""}
        ${companyEmail ? `<Email>${esc(companyEmail)}</Email>` : ""}
      </Contatti>`
      : "";

  const destinatarioXml = hasCodiceDestinatario
    ? `<CodiceDestinatario>${esc(customerDestCode)}</CodiceDestinatario>`
    : customerPec
    ? `<CodiceDestinatario>0000000</CodiceDestinatario>\n      <PECDestinatario>${esc(customerPec)}</PECDestinatario>`
    : `<CodiceDestinatario>0000000</CodiceDestinatario>`;

  const customerVatXml = customerVat
    ? `
        <IdFiscaleIVA>
          <IdPaese>IT</IdPaese>
          <IdCodice>${esc(customerVat)}</IdCodice>
        </IdFiscaleIVA>`
    : "";

  const customerFiscalXml = customerFiscal
    ? `<CodiceFiscale>${esc(customerFiscal)}</CodiceFiscale>`
    : "";

  const causaleXml = internalComment
    ? `<Causale>${esc(internalComment)}</Causale>`
    : "";

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<p:FatturaElettronica versione="FPR12"
  xmlns:ds="http://www.w3.org/2000/09/xmldsig#"
  xmlns:p="http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2 http://www.fatturapa.gov.it/export/fatturazione/sdi/fatturapa/v1.2/Schema_del_file_xml_FatturaPA_versione_1.2.xsd">

  <FatturaElettronicaHeader>

    <DatiTrasmissione>
      <IdTrasmittente>
        <IdPaese>IT</IdPaese>
        <IdCodice>${esc(vatForFilename)}</IdCodice>
      </IdTrasmittente>
      <ProgressivoInvio>${progressivo}</ProgressivoInvio>
      <FormatoTrasmissione>FPR12</FormatoTrasmissione>
      ${destinatarioXml}
    </DatiTrasmissione>

    <CedentePrestatore>
      <DatiAnagrafici>
        <IdFiscaleIVA>
          <IdPaese>IT</IdPaese>
          <IdCodice>${esc(companyVat)}</IdCodice>
        </IdFiscaleIVA>
        ${companyFiscal ? `<CodiceFiscale>${esc(companyFiscal)}</CodiceFiscale>` : ""}
        <Anagrafica>
          <Denominazione>${esc(companyName)}</Denominazione>
        </Anagrafica>
        <RegimeFiscale>RF01</RegimeFiscale>
      </DatiAnagrafici>
      <Sede>
        <Indirizzo>${esc(companyAddress)}</Indirizzo>
        <CAP>${esc(companyPostcode)}</CAP>
        <Comune>${esc(companyCity)}</Comune>
        <Provincia>${esc(companyProvince)}</Provincia>
        <Nazione>IT</Nazione>
      </Sede>${contattiXml}
    </CedentePrestatore>

    <CessionarioCommittente>
      <DatiAnagrafici>${customerVatXml}
        ${customerFiscalXml}
        <Anagrafica>
          <Denominazione>${esc(customerName)}</Denominazione>
        </Anagrafica>
      </DatiAnagrafici>
      <Sede>
        <Indirizzo>${esc(customerAddress)}</Indirizzo>
        <CAP>${esc(customerPostcode)}</CAP>
        <Comune>${esc(customerCity)}</Comune>
        <Provincia>${esc(customerProvince)}</Provincia>
        <Nazione>${esc(customerCountry === "" ? "IT" : customerCountry)}</Nazione>
      </Sede>
    </CessionarioCommittente>

  </FatturaElettronicaHeader>

  <FatturaElettronicaBody>

    <DatiGenerali>
      <DatiGeneraliDocumento>
        <TipoDocumento>${tipoDocumento}</TipoDocumento>
        <Divisa>EUR</Divisa>
        <Data>${docDate}</Data>
        <Numero>${esc(fullNumber)}</Numero>
        <ImportoTotaleDocumento>${round2(totalGross)}</ImportoTotaleDocumento>
        ${causaleXml}
      </DatiGeneraliDocumento>
    </DatiGenerali>

    <DatiBeniServizi>
      ${linesXml}
      ${riepilogoXml}
    </DatiBeniServizi>

    <DatiPagamento>
      <CondizioniPagamento>TP02</CondizioniPagamento>
      <DettaglioPagamento>
        <ModalitaPagamento>${modalitaPagamento}</ModalitaPagamento>
        <DataScadenzaPagamento>${paymentDate}</DataScadenzaPagamento>
        <ImportoPagamento>${paymentAmount}</ImportoPagamento>
      </DettaglioPagamento>
    </DatiPagamento>

  </FatturaElettronicaBody>

</p:FatturaElettronica>`;

  const filename = `IT${vatForFilename}_${progressivo}.xml`;

  return {
    xml,
    filename,
    invoiceNumber: fullNumber,
    date: docDate,
    customerName,
    totalNet: round2(totalWithoutTax),
    totalVat: round2(vatAmount),
    totalGross: round2(totalGross),
    lineCount: lineItems.length,
  };
}

export function convertEasyfattToFatturaPA(xmlString: string): ConversionResult[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlString, "application/xml");

  const parseError = doc.querySelector("parsererror");
  if (parseError) {
    throw new Error("Il file XML non è valido. Verifica che sia un export corretto di Danea Easyfatt.");
  }

  const root = doc.documentElement;
  if (root.tagName !== "EasyfattDocuments") {
    throw new Error("Il file non sembra un export di Danea Easyfatt. Cerca il tag radice <EasyfattDocuments>.");
  }

  const company = doc.querySelector("Company");
  if (!company) throw new Error("Sezione <Company> non trovata nel file.");

  const documents = Array.from(doc.querySelectorAll("Document"));
  if (documents.length === 0) throw new Error("Nessun <Document> trovato nel file.");

  return documents.map((docEl) => {
    const rawNumber = docEl.querySelector("Number")?.textContent?.trim() ?? "";
    const numericPart = rawNumber.replace(/\D/g, "");
    const progressivo = numericPart
      ? numericPart.padStart(5, "0")
      : rawNumber.slice(0, 10) || "00001";
    return convertDocument(docEl, company, progressivo);
  });
}
