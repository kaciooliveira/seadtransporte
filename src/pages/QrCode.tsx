/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║         KEST DIGITAL — Soluções Inteligentes                    ║
 * ║   Sistema de Gestão de Logística e Escala de Motoristas         ║
 * ╠══════════════════════════════════════════════════════════════════╣
 * ║  Copyright (c) 2025 Raimundo Kácio de Oliveira                  ║
 * ║  Goiânia, Goiás, Brasil — Todos os direitos reservados.         ║
 * ╠══════════════════════════════════════════════════════════════════╣
 * ║  É proibida a reprodução, cópia, distribuição ou uso comercial  ║
 * ║  deste software sem autorização expressa por escrito do autor.  ║
 * ║  Registro de Software — INPI/Brasil                             ║
 * ╚══════════════════════════════════════════════════════════════════╝
 */
import { QRCodeCanvas } from 'qrcode.react';
import { Download, ExternalLink } from 'lucide-react';

export default function QrCode() {
  const dashboardUrl = `${window.location.origin}/public-dashboard`;

  const downloadQR = () => {
    const canvas = document.getElementById('qr-code') as HTMLCanvasElement;
    if (canvas) {
      const pngUrl = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      downloadLink.href = pngUrl;
      downloadLink.download = 'qrcode.png';
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center p-8 bg-white rounded-xl shadow-sm border border-slate-200">
      <h2 className="text-2xl font-bold text-slate-800 mb-4">QR Code de Transparência</h2>
      <p className="text-slate-500 mb-8 text-center">Escaneie o QR Code para acessar o painel público.</p>
      
      <div className="p-4 bg-white border border-slate-200 rounded-lg mb-8">
        <QRCodeCanvas id="qr-code" value={dashboardUrl} size={256} />
      </div>

      <div className="flex gap-4">
        <button onClick={downloadQR} className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-sm font-medium transition-colors">
          <Download className="w-4 h-4" />
          Baixar QR Code
        </button>
        <a href={dashboardUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 transition-colors">
          <ExternalLink className="w-4 h-4" />
          Abrir Painel
        </a>
      </div>

      <div className="mt-12 pt-6 border-t border-slate-100 text-center w-full max-w-xs">
        <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">
          Powered by
        </p>
        <p className="text-xs font-bold text-slate-600">
          KEST DIGITAL — Soluções Inteligentes
        </p>
      </div>
    </div>
  );
}
