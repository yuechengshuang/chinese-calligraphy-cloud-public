import { useId, useState } from 'react';
import type { SourcePdf } from './schema';

export function SourcePdfViewer({ pdf, title }: { pdf: SourcePdf; title: string }) {
  const [expanded, setExpanded] = useState(false);
  const previewId = useId();
  const canPreview = typeof navigator !== 'undefined' && navigator.pdfViewerEnabled;
  const pageUrl = new URL(pdf.url);
  pageUrl.hash = 'page=' + pdf.page;

  return <>
    <a className="seg-btn image-overview-toggle" href={pageUrl.href} target="_blank" rel="noreferrer">
      打开论文 PDF 第 {pdf.page} 页 <span aria-hidden="true">↗</span>
    </a>
    {canPreview && (
      <>
        <button type="button" className="seg-btn image-overview-toggle" aria-expanded={expanded}
          aria-controls={previewId} onClick={() => setExpanded(value => !value)}>
          {expanded ? '收起论文预览' : '站内预览论文图版'}
        </button>
        <div className="work-source-pdf" id={previewId} hidden={!expanded}>
          {expanded && (
            <figure>
              <iframe src={pageUrl.href} title={title} referrerPolicy="no-referrer" />
              <figcaption>
                {pdf.attribution} · <a href={pdf.licenseUrl} target="_blank" rel="noreferrer">{pdf.licenseLabel}</a>
              </figcaption>
            </figure>
          )}
        </div>
      </>
    )}
  </>;
}
