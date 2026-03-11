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
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export const gerarPDFRelatorio = ({ tipo, periodo, dados, config }: any) => {
  const doc = new jsPDF();
  const now = new Date();
  const timestamp = format(now, 'dd/MM/yyyy HH:mm');
  const nomeSistema = config?.nome_sistema || 'SEAD Transporte';

  // Barra azul no topo
  doc.setFillColor(28, 109, 208); // #1C6DD0
  doc.rect(0, 0, 210, 22, 'F');

  // Logo (se existir)
  if (config?.pdf_logo) {
    try {
      doc.addImage(config.pdf_logo, 'PNG', 14, 4, 14, 14);
    } catch (e) {
      console.error('Erro ao adicionar logo ao PDF', e);
    }
  }

  // Título Dinâmico
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(nomeSistema.toUpperCase(), config?.pdf_logo ? 32 : 14, 12);

  // Subtítulo
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text(config?.pdf_nome_setor || 'Secretaria de Estado de Administração de Goiás', config?.pdf_logo ? 32 : 14, 18);

  // Nome do relatório e data
  doc.setFontSize(10);
  doc.text(tipo.toUpperCase(), 196, 12, { align: 'right' });
  doc.setFontSize(8);
  doc.text(`Gerado em: ${timestamp}`, 196, 18, { align: 'right' });

  // Período de referência
  doc.setFillColor(245, 247, 250); // #F5F7FA
  doc.rect(14, 28, 182, 10, 'F');
  doc.setTextColor(51, 65, 85);
  doc.setFontSize(9);
  doc.text(`Período de Referência: ${format(new Date(periodo.dataInicio), 'dd/MM/yyyy')} até ${format(new Date(periodo.dataFim), 'dd/MM/yyyy')}`, 18, 34.5);

  // KPIs (se existirem)
  if (dados.summary) {
    const kpis = [
      { label: 'Total Viagens', value: dados.summary.total_viagens },
      { label: 'D. Cheias', value: dados.summary.total_dias_cheios },
      { label: 'Total R$', value: `R$ ${dados.summary.total_geral_reais?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` },
      { label: 'Média/Viagem', value: `R$ ${dados.summary.media_por_viagem?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` }
    ];

    kpis.forEach((kpi, i) => {
      const x = 14 + (i * 46);
      doc.setDrawColor(28, 109, 208);
      doc.setLineWidth(0.5);
      doc.line(x, 42, x + 44, 42); // Borda top azul
      doc.setFillColor(255, 255, 255);
      doc.rect(x, 42, 44, 15, 'F');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(kpi.label, x + 2, 47);
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      doc.setFont('helvetica', 'bold');
      doc.text(String(kpi.value), x + 2, 53);
    });
  }

  // Tabela Principal
  const tableData = dados.tableData || [];
  const tableHeaders = dados.tableHeaders || [];

  autoTable(doc, {
    head: [tableHeaders],
    body: tableData,
    startY: dados.summary ? 65 : 45,
    theme: 'striped',
    headStyles: {
      fillColor: [28, 109, 208],
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: 'bold'
    },
    alternateRowStyles: {
      fillColor: [240, 247, 255]
    },
    styles: {
      fontSize: 7,
      cellPadding: 2
    },
    didParseCell: (data) => {
      // Colorir coluna Status ou % se necessário
      if (data.section === 'body') {
        const cellText = String(data.cell.raw).toLowerCase();
        if (cellText === 'acima') data.cell.styles.textColor = [220, 38, 38]; // Vermelho
        if (cellText === 'abaixo') data.cell.styles.textColor = [22, 163, 74]; // Verde
        if (cellText === 'equilibrado') data.cell.styles.textColor = [217, 119, 6]; // Amarelo
      }
    }
  });

  // Rodapé em todas as páginas
  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(`${nomeSistema} · Gestor: ${config?.pdf_nome_gestor || 'Não informado'} · Documento gerado automaticamente`, 14, 287);
    doc.text(`Powered by KEST DIGITAL`, 14, 292);
    doc.text(`Página ${i} de ${pageCount}`, 196, 287, { align: 'right' });
  }

  const fileName = `${nomeSistema.replace(/\s+/g, '_')}_Relatorio_${tipo.replace(/\s+/g, '_')}_${format(now, 'yyyyMMdd_HHmm')}.pdf`;
  doc.save(fileName);
};
