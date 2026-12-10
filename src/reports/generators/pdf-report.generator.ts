import { Injectable } from '@nestjs/common';
// eslint-disable-next-line @typescript-eslint/no-require-imports
import PDFDocument = require('pdfkit');
import { ReportFormat } from '../reports.entity';
import {
  GeneratedReportFile,
  GenerateReportContext,
  ReportCellValue,
  ReportDataset,
  ReportGenerator,
} from './report-generator.abstract';

@Injectable()
export class PdfReportGenerator extends ReportGenerator {
  readonly format = ReportFormat.PDF;
  readonly mimeType = 'application/pdf';
  readonly extension = 'pdf';

  async generate(
    dataset: ReportDataset,
    context: GenerateReportContext,
  ): Promise<GeneratedReportFile> {
    const buffer = await this.renderPdfBuffer(dataset, context);

    return {
      buffer,
      fileName: this.buildFileName(context.name, context.reportId),
      mimeType: this.mimeType,
      extension: this.extension,
    };
  }

  private renderPdfBuffer(
    dataset: ReportDataset,
    context: GenerateReportContext,
  ): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 40, size: 'A4' });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err: Error) => reject(err));

      const generatedAt = (context.generatedAt ?? new Date()).toISOString();

      doc.fontSize(18).font('Helvetica-Bold').text(context.name);
      doc.moveDown(0.3);
      doc
        .fontSize(9)
        .font('Helvetica')
        .fillColor('#555555')
        .text(`Report ID: ${context.reportId}`)
        .text(`Generated At: ${generatedAt}`)
        .text(`Total Records: ${dataset.rows.length}`);

      if (context.filters && Object.keys(context.filters).length > 0) {
        doc.text(`Filters: ${JSON.stringify(context.filters)}`);
      }

      doc.fillColor('#000000').moveDown(1);

      if (dataset.rows.length === 0) {
        doc
          .fontSize(11)
          .font('Helvetica-Oblique')
          .text('No records matched the requested filters.');
        doc.end();
        return;
      }

      const usableWidth =
        doc.page.width - doc.page.margins.left - doc.page.margins.right;
      const columnWidth = usableWidth / Math.max(dataset.columns.length, 1);

      this.drawRow(doc, dataset.columns, columnWidth, true);

      for (const row of dataset.rows) {
        if (doc.y > doc.page.height - doc.page.margins.bottom - 30) {
          doc.addPage();
          this.drawRow(doc, dataset.columns, columnWidth, true);
        }

        const values = dataset.columns.map((col) => this.formatCell(row[col]));
        this.drawRow(doc, values, columnWidth, false);
      }

      doc.end();
    });
  }

  private drawRow(
    doc: PDFKit.PDFDocument,
    cells: string[],
    columnWidth: number,
    isHeader: boolean,
  ): void {
    const startY = doc.y;
    const startX = doc.page.margins.left;

    doc.font(isHeader ? 'Helvetica-Bold' : 'Helvetica').fontSize(8);

    cells.forEach((cell, index) => {
      doc.text(cell, startX + index * columnWidth, startY, {
        width: columnWidth - 4,
        ellipsis: true,
        lineBreak: false,
      });
    });

    doc.y = startY + 16;

    if (isHeader) {
      doc
        .moveTo(startX, doc.y - 3)
        .lineTo(doc.page.width - doc.page.margins.right, doc.y - 3)
        .strokeColor('#cccccc')
        .stroke()
        .strokeColor('#000000');
    }
  }

  private formatCell(value: ReportCellValue): string {
    if (value === null || value === undefined) {
      return '';
    }
    return value instanceof Date ? value.toISOString() : String(value);
  }
}
