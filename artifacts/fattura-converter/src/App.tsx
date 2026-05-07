import { useState, useRef, useCallback } from "react";
import { convertEasyfattToFatturaPA, type ConversionResult } from "@/lib/converter";

type Step = "idle" | "ready" | "success" | "error";

export default function App() {
  const [step, setStep] = useState<Step>("idle");
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState<ConversionResult | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const processFile = useCallback((file: File) => {
    if (!file.name.toLowerCase().endsWith(".xml") && !file.name.toLowerCase().endsWith(".defxml")) {
      setErrorMsg("Seleziona un file XML o DefXml esportato da Danea Easyfatt.");
      setStep("error");
      return;
    }
    setFileName(file.name);
    setStep("ready");
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const xmlString = e.target?.result as string;
        const converted = convertEasyfattToFatturaPA(xmlString);
        setResult(converted);
        setStep("success");
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : "Errore durante la conversione.");
        setStep("error");
      }
    };
    reader.readAsText(file, "UTF-8");
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  }, [processFile]);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  }, [processFile]);

  const handleDownload = () => {
    if (!result) return;
    const blob = new Blob([result.xml], { type: "application/xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = result.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setStep("idle");
    setResult(null);
    setFileName("");
    setErrorMsg("");
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center text-white text-lg font-bold shadow">
            F
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-800 leading-tight">Convertitore FatturaPA</h1>
            <p className="text-xs text-slate-500">Da Danea Easyfatt a XML per l'Agenzia delle Entrate</p>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-2xl space-y-6">

          {/* Step: idle or error */}
          {(step === "idle" || step === "error") && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="px-8 pt-8 pb-6">
                <h2 className="text-xl font-semibold text-slate-800 mb-1">Carica il file Danea</h2>
                <p className="text-sm text-slate-500 mb-6">
                  Trascina qui il file <strong>.DefXml</strong> esportato da Danea Easyfatt,
                  oppure clicca per selezionarlo.
                </p>

                {/* Drop zone */}
                <div
                  onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => inputRef.current?.click()}
                  className={`
                    relative cursor-pointer rounded-xl border-2 border-dashed transition-all duration-200
                    flex flex-col items-center justify-center py-12 px-6 text-center
                    ${dragging
                      ? "border-blue-500 bg-blue-50"
                      : "border-slate-300 bg-slate-50 hover:border-blue-400 hover:bg-blue-50"
                    }
                  `}
                >
                  <input
                    ref={inputRef}
                    type="file"
                    accept=".xml,.defxml,.DefXml"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  <div className={`text-5xl mb-4 transition-transform ${dragging ? "scale-110" : ""}`}>
                    📄
                  </div>
                  <p className="font-medium text-slate-700">
                    {dragging ? "Rilascia il file qui" : "Trascina o clicca per caricare"}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">Formati supportati: .DefXml, .xml</p>
                </div>

                {/* Error */}
                {step === "error" && (
                  <div className="mt-4 p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3">
                    <span className="text-red-500 text-xl mt-0.5">⚠️</span>
                    <div>
                      <p className="font-medium text-red-700 text-sm">Errore di conversione</p>
                      <p className="text-red-600 text-sm mt-0.5">{errorMsg}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* How it works */}
              <div className="bg-slate-50 border-t border-slate-100 px-8 py-5">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Come funziona</p>
                <div className="flex gap-6 text-sm text-slate-600">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 font-bold text-xs flex items-center justify-center">1</span>
                    Carica il file Danea
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 font-bold text-xs flex items-center justify-center">2</span>
                    Conversione automatica
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 font-bold text-xs flex items-center justify-center">3</span>
                    Scarica il file XML
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step: ready (loading) */}
          {step === "ready" && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-10 flex flex-col items-center justify-center gap-4">
              <div className="w-14 h-14 rounded-full border-4 border-blue-200 border-t-blue-600 animate-spin" />
              <p className="font-medium text-slate-700">Conversione in corso...</p>
              <p className="text-sm text-slate-400">{fileName}</p>
            </div>
          )}

          {/* Step: success */}
          {step === "success" && result && (
            <div className="space-y-4">
              {/* Success card */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="bg-green-50 border-b border-green-100 px-8 py-5 flex items-center gap-3">
                  <span className="text-3xl">✅</span>
                  <div>
                    <p className="font-semibold text-green-800">Conversione completata!</p>
                    <p className="text-sm text-green-600">Il file è pronto per il portale dell'Agenzia delle Entrate</p>
                  </div>
                </div>

                {/* Summary */}
                <div className="px-8 py-6">
                  <div className="grid grid-cols-2 gap-4 mb-6">
                    <div className="bg-slate-50 rounded-xl p-4">
                      <p className="text-xs text-slate-400 uppercase tracking-wide font-semibold mb-1">Cliente</p>
                      <p className="font-medium text-slate-800 text-sm">{result.customerName}</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-4">
                      <p className="text-xs text-slate-400 uppercase tracking-wide font-semibold mb-1">N° Fattura</p>
                      <p className="font-medium text-slate-800 text-sm">{result.invoiceNumber} — {result.date}</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-4">
                      <p className="text-xs text-slate-400 uppercase tracking-wide font-semibold mb-1">Imponibile</p>
                      <p className="font-medium text-slate-800">€ {result.totalNet}</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-4">
                      <p className="text-xs text-slate-400 uppercase tracking-wide font-semibold mb-1">IVA</p>
                      <p className="font-medium text-slate-800">€ {result.totalVat}</p>
                    </div>
                    <div className="bg-blue-50 rounded-xl p-4 col-span-2">
                      <p className="text-xs text-blue-400 uppercase tracking-wide font-semibold mb-1">Totale documento</p>
                      <p className="font-bold text-blue-800 text-lg">€ {result.totalGross}</p>
                      <p className="text-xs text-blue-400 mt-1">{result.lineCount} righe • {result.filename}</p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-3">
                    <button
                      onClick={handleDownload}
                      className="flex-1 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold py-3 px-6 rounded-xl transition-colors flex items-center justify-center gap-2 shadow-sm"
                    >
                      <span>⬇️</span> Scarica XML FatturaPA
                    </button>
                    <button
                      onClick={handleReset}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium py-3 px-5 rounded-xl transition-colors text-sm"
                    >
                      Nuovo file
                    </button>
                  </div>
                </div>
              </div>

              {/* Note */}
              <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-4 text-sm text-amber-800">
                <p className="font-semibold mb-1">⚠️ Prima di inviare allo SDI</p>
                <ul className="space-y-1 text-amber-700 list-disc list-inside">
                  <li>Verifica il <strong>Regime Fiscale</strong> (impostato RF01 — ordinario)</li>
                  <li>Il <strong>ProgressivoInvio</strong> deve essere univoco per ogni trasmissione</li>
                  <li>Carica su <a href="https://ivaservizi.agenziaentrate.gov.it/" target="_blank" rel="noopener noreferrer" className="underline font-medium">fatture e corrispettivi AdE</a> → Fattura elettronica → Invia fattura</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="py-4 text-center text-xs text-slate-400 border-t border-slate-100 bg-white">
        Convertitore locale — nessun dato viene inviato a server esterni
      </footer>
    </div>
  );
}
