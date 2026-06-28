const puppeteer = require('puppeteer');
const db = require('../config/db');
const path = require('path');
const fs = require('fs');

exports.generatePdf = async (inspectionId) => {
  // Ensure pdf directory exists
  const pdfDir = path.join(__dirname, '..', 'pdfs');
  if (!fs.existsSync(pdfDir)) {
    fs.mkdirSync(pdfDir, { recursive: true });
  }

  // Fetch full inspection data
  const inspectionResult = await db.query(
    `SELECT 
      i.id, 
      i.template_id, 
      t.name as template_name,
      t.slides as template_slides,
      i.engineer_id,
      eng.name as engineer_name,
      eng.engineer_id as engineer_custom_id,
      i.client_id,
      cl.name as client_name,
      cl.mobile as client_mobile,
      i.status,
      i.form_data,
      i.created_at,
      i.submitted_at
    FROM inspections i
    LEFT JOIN templates t ON i.template_id = t.id
    LEFT JOIN users eng ON i.engineer_id = eng.id
    LEFT JOIN users cl ON i.client_id = cl.id
    WHERE i.id = $1`,
    [inspectionId]
  );

  if (inspectionResult.rows.length === 0) {
    throw new Error(`Inspection report #${inspectionId} not found.`);
  }

  const inspection = inspectionResult.rows[0];

  // Fetch images
  const imagesResult = await db.query(
    'SELECT slide_index, type, file_path, gps_lat, gps_lng, address, captured_at FROM images WHERE inspection_id = $1 ORDER BY id ASC',
    [inspectionId]
  );
  const images = imagesResult.rows;

  // Render HTML template
  const htmlContent = buildHtmlReport(inspection, images);

  // Run Puppeteer
  const browser = await puppeteer.launch({
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    headless: 'new'
  });

  try {
    const page = await browser.newPage();
    await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

    const pdfPath = path.join(pdfDir, `report-${inspectionId}.pdf`);
    
    // Save as PDF
    await page.pdf({
      path: pdfPath,
      format: 'A4',
      margin: {
        top: '20mm',
        bottom: '20mm',
        left: '15mm',
        right: '15mm'
      },
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: `
        <div style="font-size: 8px; color: #94a3b8; width: 100%; border-bottom: 1px solid #e2e8f0; padding-bottom: 5px; margin-left: 15mm; margin-right: 15mm; display: flex; justify-content: space-between;">
          <span>Field Inspection Report - #${inspection.id}</span>
          <span>${inspection.template_name}</span>
        </div>`,
      footerTemplate: `
        <div style="font-size: 8px; color: #94a3b8; width: 100%; border-top: 1px solid #e2e8f0; padding-top: 5px; margin-left: 15mm; margin-right: 15mm; display: flex; justify-content: space-between;">
          <span>Report Generated on ${new Date().toLocaleDateString()}</span>
          <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
        </div>`
    });

    return pdfPath;
  } finally {
    await browser.close();
  }
};

// Assemble HTML Content
function buildHtmlReport(inspection, images) {
  const slides = inspection.template_slides || [];
  const formData = inspection.form_data || {};
  
  // Format dates
  const createdDate = new Date(inspection.created_at).toLocaleString();
  const submittedDate = inspection.submitted_at 
    ? new Date(inspection.submitted_at).toLocaleString() 
    : 'Not Submitted';

  // Generate slides content
  let slidesHtml = '';
  slides.forEach((slide, index) => {
    const slideId = `slide_${index}`;
    const slideAnswers = formData[slideId] || {};
    const slideFields = slide.fields || [];

    // Filter images for this slide
    const slideImages = images.filter(img => img.slide_index === index);
    const beforeImages = slideImages.filter(img => img.type === 'before');
    const afterImages = slideImages.filter(img => img.type === 'after');
    const regularImages = slideImages.filter(img => img.type === 'regular');

    let fieldsHtml = '';
    slideFields.forEach(field => {
      // Before/After fields do not have standard text values in form_data
      if (field.type === 'before_after') {
        return;
      }
      
      const answerVal = slideAnswers[field.id] !== undefined ? slideAnswers[field.id] : 'N/A';
      fieldsHtml += `
        <div class="field-row">
          <span class="field-label">${field.label}:</span>
          <span class="field-value">${answerVal}</span>
        </div>
      `;
    });

    // Render Side-by-Side before/after comparison if present
    let comparisonsHtml = '';
    const maxComparisons = Math.max(beforeImages.length, afterImages.length);
    if (maxComparisons > 0) {
      comparisonsHtml += '<div class="comparison-section"><h3>Before / After Comparison</h3>';
      for (let i = 0; i < maxComparisons; i++) {
        const beforeImg = beforeImages[i];
        const afterImg = afterImages[i];

        comparisonsHtml += `
          <div class="comparison-grid">
            <div class="img-container">
              <div class="badge badge-before">BEFORE</div>
              ${beforeImg ? renderImageTag(beforeImg) : '<div class="placeholder-img">No before image uploaded</div>'}
              ${beforeImg ? renderImageMetadata(beforeImg) : ''}
            </div>
            <div class="img-container">
              <div class="badge badge-after">AFTER</div>
              ${afterImg ? renderImageTag(afterImg) : '<div class="placeholder-img">No after image uploaded</div>'}
              ${afterImg ? renderImageMetadata(afterImg) : ''}
            </div>
          </div>
        `;
      }
      comparisonsHtml += '</div>';
    }

    // Render Regular image uploads
    let regularImagesHtml = '';
    if (regularImages.length > 0) {
      regularImagesHtml += '<div class="images-section"><h3>Uploaded Inspection Photos</h3><div class="images-grid">';
      regularImages.forEach(img => {
        regularImagesHtml += `
          <div class="img-container">
            ${renderImageTag(img)}
            ${renderImageMetadata(img)}
          </div>
        `;
      });
      regularImagesHtml += '</div></div>';
    }

    slidesHtml += `
      <div class="slide-card">
        <h2 class="slide-title">Step ${index + 1}: ${slide.title}</h2>
        <div class="fields-grid">
          ${fieldsHtml || '<p class="no-fields">No text responses in this step.</p>'}
        </div>
        ${comparisonsHtml}
        ${regularImagesHtml}
      </div>
    `;
  });

  // Resolve absolute path for styling reference
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Field Inspection Report #${inspection.id}</title>
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
          color: #1e293b;
          line-height: 1.5;
          margin: 0;
          padding: 0;
          font-size: 11pt;
        }
        h1, h2, h3 {
          margin-top: 0;
          color: #0f172a;
        }
        h1 {
          font-size: 22pt;
          border-bottom: 2px solid #3b82f6;
          padding-bottom: 8px;
          margin-bottom: 15px;
        }
        .meta-container {
          display: flex;
          justify-content: space-between;
          margin-bottom: 30px;
          background-color: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 6px;
          padding: 15px;
        }
        .meta-column {
          width: 48%;
        }
        .meta-row {
          margin-bottom: 6px;
        }
        .meta-label {
          font-weight: 600;
          color: #475569;
        }
        .slide-card {
          margin-bottom: 40px;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          padding: 20px;
          page-break-inside: avoid;
        }
        .slide-title {
          font-size: 14pt;
          color: #1e3a8a;
          border-bottom: 1px solid #e2e8f0;
          padding-bottom: 6px;
          margin-bottom: 15px;
        }
        .fields-grid {
          margin-bottom: 20px;
        }
        .field-row {
          display: flex;
          padding: 6px 0;
          border-bottom: 1px dashed #f1f5f9;
        }
        .field-label {
          width: 35%;
          font-weight: 600;
          color: #475569;
        }
        .field-value {
          width: 65%;
          color: #0f172a;
        }
        .comparison-section {
          margin-top: 20px;
        }
        .comparison-section h3, .images-section h3 {
          font-size: 11pt;
          color: #475569;
          margin-bottom: 10px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        .comparison-grid {
          display: flex;
          justify-content: space-between;
          margin-bottom: 15px;
        }
        .img-container {
          width: 49%;
          border: 1px solid #e2e8f0;
          border-radius: 6px;
          padding: 8px;
          box-sizing: border-box;
          background-color: #ffffff;
          position: relative;
        }
        .badge {
          position: absolute;
          top: 12px;
          left: 12px;
          padding: 3px 8px;
          font-size: 7pt;
          font-weight: bold;
          border-radius: 4px;
          color: white;
        }
        .badge-before {
          background-color: #ef4444;
        }
        .badge-after {
          background-color: #10b981;
        }
        .report-img {
          width: 100%;
          height: auto;
          max-height: 180px;
          object-fit: contain;
          border-radius: 4px;
          background-color: #f8fafc;
        }
        .placeholder-img {
          width: 100%;
          height: 150px;
          background-color: #f1f5f9;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #94a3b8;
          font-size: 9pt;
          border-radius: 4px;
          border: 1px dashed #cbd5e1;
        }
        .img-meta {
          margin-top: 8px;
          font-size: 8pt;
          color: #64748b;
        }
        .img-meta-row {
          margin-bottom: 2px;
        }
        .images-grid {
          display: flex;
          flex-wrap: wrap;
          gap: 15px;
        }
        .images-grid .img-container {
          width: 48%;
        }
        .no-fields {
          color: #64748b;
          font-style: italic;
        }
      </style>
    </head>
    <body>
      <h1>Field Inspection Report</h1>
      <div class="meta-container">
        <div class="meta-column">
          <div class="meta-row"><span class="meta-label">Inspection Template:</span> ${inspection.template_name}</div>
          <div class="meta-row"><span class="meta-label">Report ID:</span> #${inspection.id}</div>
          <div class="meta-row"><span class="meta-label">Client Name:</span> ${inspection.client_name || 'N/A'}</div>
          <div class="meta-row"><span class="meta-label">Client Mobile:</span> ${inspection.client_mobile || 'N/A'}</div>
        </div>
        <div class="meta-column">
          <div class="meta-row"><span class="meta-label">Assigned Engineer:</span> ${inspection.engineer_name} (ID: ${inspection.engineer_custom_id})</div>
          <div class="meta-row"><span class="meta-label">Status:</span> <span style="text-transform: uppercase; font-weight: bold; color: ${inspection.status === 'submitted' ? '#10b981' : '#f59e0b'};">${inspection.status}</span></div>
          <div class="meta-row"><span class="meta-label">Created At:</span> ${createdDate}</div>
          <div class="meta-row"><span class="meta-label">Submitted At:</span> ${submittedDate}</div>
        </div>
      </div>
      
      ${slidesHtml}
    </body>
    </html>
  `;
}

// Render image tag helper
function renderImageTag(image) {
  // We resolve the absolute path to image file
  const fullPath = path.join(__dirname, '..', image.file_path);
  // Prepare file URL for Puppeteer
  const fileUrl = `file://${fullPath.replace(/\\/g, '/')}`;
  return `<img class="report-img" src="${fileUrl}" alt="Inspection image" />`;
}

// Render metadata below image
function renderImageMetadata(image) {
  const timestamp = new Date(image.captured_at).toLocaleString();
  const addressStr = image.address ? image.address : 'GPS coordinates not resolved to address.';
  const latLngStr = image.gps_lat && image.gps_lng 
    ? `Lat: ${image.gps_lat}, Lng: ${image.gps_lng}`
    : 'No GPS data';
    
  return `
    <div class="img-meta">
      <div class="img-meta-row"><strong>Captured:</strong> ${timestamp}</div>
      <div class="img-meta-row"><strong>GPS:</strong> ${latLngStr}</div>
      <div class="img-meta-row"><strong>Address:</strong> ${addressStr}</div>
    </div>
  `;
}
