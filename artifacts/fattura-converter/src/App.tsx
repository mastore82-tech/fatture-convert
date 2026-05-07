import { useState, useRef, useCallback } from "react";
import { convertEasyfattToFatturaPA, type ConversionResult } from "@/lib/converter";

type Step = "idle" | "ready" | "success" | "error";

export default function App() {
  const [step, setStep] = useState<Step>("idle");
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState("");
  const [results, setResults] = useState<ConversionResult[]>([]);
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
        setResults(converted);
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

  const handleDownloadSingle = (result: ConversionResult) => {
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
    setResults([]);
    setFileName("");
    setErrorMsg("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const totalGross = results.reduce((acc, r) => acc + parseFloat(r.totalGross), 0);
  const totalNet = results.reduce((acc, r) => acc + parseFloat(r.totalNet), 0);
  const totalVat = results.reduce((acc, r) => acc + parseFloat(r.totalVat), 0);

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

          {/* idle / error */}
          {(step === "idle" || step === "error") && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="px-8 pt-8 pb-6">
                <h2 className="text-xl font-semibold text-slate-800 mb-1">Carica il file Danea</h2>
                <p className="text-sm text-slate-500 mb-6">
                  Trascina qui il file <strong>.DefXml</strong> esportato da Danea Easyfatt.
                  Supporta file con <strong>una o più fatture</strong>.
                </p>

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
                    Scarica gli XML
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Loading */}
          {step === "ready" && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-10 flex flex-col items-center justify-center gap-4">
              <div className="w-14 h-14 rounded-full border-4 border-blue-200 border-t-blue-600 animate-spin" />
              <p className="font-medium text-slate-700">Conversione in corso...</p>
              <p className="text-sm text-slate-400">{fileName}</p>
            </div>
          )}

          {/* Success */}
          {step === "success" && results.length > 0 && (
            <div className="space-y-4">

              {/* Header banner */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="bg-green-50 border-b border-green-100 px-8 py-5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">✅</span>
                    <div>
                      <p className="font-semibold text-green-800">
                        {results.length === 1
                          ? "Conversione completata!"
                          : `${results.length} fatture convertite!`}
                      </p>
                      <p className="text-sm text-green-600">
                        {results.length === 1
                          ? "File pronto per il portale SDI"
                          : "Scarica ogni XML e caricalo singolarmente sul portale SDI"}
                      </p>
                    </div>
                  </div>
                  {results.length > 1 && (
                    <div className="text-right">
                      <p className="text-xs text-green-600 font-medium">Totale complessivo</p>
                      <p className="text-xl font-bold text-green-800">€ {totalGross.toFixed(2)}</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        imp. € {totalNet.toFixed(2)} · IVA € {totalVat.toFixed(2)}
                      </p>
                    </div>
                  )}
                </div>

                {/* Single invoice action */}
                {results.length === 1 && (
                  <div className="px-8 py-5 flex gap-3">
                    <button
                      onClick={() => handleDownloadSingle(results[0])}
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
                )}

                {/* Multi-invoice: just reset button in header */}
                {results.length > 1 && (
                  <div className="px-8 py-4 flex justify-end">
                    <button
                      onClick={handleReset}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium py-2 px-4 rounded-lg transition-colors text-sm"
                    >
                      Nuovo file
                    </button>
                  </div>
                )}
              </div>

              {/* Individual invoice cards — each with its own prominent download button */}
              {results.length > 1 && (
                <div className="space-y-3">
                  {results.map((result, idx) => (
                    <div
                      key={idx}
                      className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden"
                    >
                      <div className="px-6 py-4 flex items-center gap-4">
                        <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-600 font-bold text-sm flex items-center justify-center flex-shrink-0">
                          {idx + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-slate-800 text-sm truncate">{result.customerName}</p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            N° {result.invoiceNumber} · {result.date} · {result.lineCount} righe
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0 mr-2">
                          <p className="font-semibold text-slate-800">€ {result.totalGross}</p>
                          <p className="text-xs text-slate-400 font-mono">{result.filename}</p>
                        </div>
                      </div>
                      <div className="px-6 pb-4">
                        <button
                          onClick={() => handleDownloadSingle(result)}
                          className="w-full bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold py-2.5 px-4 rounded-lg transition-colors flex items-center justify-center gap-2 text-sm shadow-sm"
                        >
                          <span>⬇️</span> Scarica {result.filename}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Note */}
              <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-4 text-sm text-amber-800">
                <p className="font-semibold mb-1">⚠️ Prima di inviare allo SDI</p>
                <ul className="space-y-1 text-amber-700 list-disc list-inside">
                  <li>Verifica il <strong>Regime Fiscale</strong> (impostato RF01 — ordinario)</li>
                  <li>Il <strong>ProgressivoInvio</strong> corrisponde al numero fattura Danea</li>
                  <li>Carica su <a href="https://ivaservizi.agenziaentrate.gov.it/" target="_blank" rel="noopener noreferrer" className="underline font-medium">fatture e corrispettivi AdE</a> → Fattura elettronica → Invia fattura (un file XML alla volta)</li>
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
