const pptxgen = require('pptxgenjs');
const db = require('../config/db');
const path = require('path');
const fs = require('fs');

exports.generatePptx = async (inspectionId) => {
  // Fetch site inspection data
  const result = await db.query(
    `SELECT i.id, i.form_data, i.created_at, eng.name as engineer_name
     FROM inspections i
     LEFT JOIN users eng ON i.engineer_id = eng.id
     WHERE i.id = $1`,
    [inspectionId]
  );

  if (result.rows.length === 0) {
    throw new Error(`Site report #${inspectionId} not found.`);
  }

  const inspection = result.rows[0];
  const formData = typeof inspection.form_data === 'string' 
    ? JSON.parse(inspection.form_data) 
    : inspection.form_data;
  
  const siteName = formData.siteName || `Site #${inspectionId}`;
  const slidesList = formData.slides || [];

  // Create presentation
  const pptx = new pptxgen();
  pptx.layout = 'LAYOUT_16x9';

  // If no slides, add a default placeholder slide
  if (slidesList.length === 0) {
    const slide = pptx.addSlide();
    slide.background = { color: '0B0F19' };
    slide.addText(`Site Report: ${siteName}`, {
      x: 1.0, y: 2.0, w: 8.0, h: 1.0,
      fontSize: 28, bold: true, color: 'F3F4F6',
      align: 'center', fontFace: 'Arial'
    });
    slide.addText('No slides added yet.', {
      x: 1.0, y: 3.5, w: 8.0, h: 1.0,
      fontSize: 18, color: '9CA3AF',
      align: 'center', fontFace: 'Arial'
    });
    return await pptx.write('nodebuffer');
  }

  // Generate slides
  for (let i = 0; i < slidesList.length; i++) {
    const slideData = slidesList[i];
    const slide = pptx.addSlide();
    
    // Premium dark theme background
    slide.background = { color: '0B0F19' };

    if (slideData.layout === 'only_title') {
      // 1. Cover / Title Only Slide
      slide.addShape(pptx.ShapeType.rect, {
        x: 0.5, y: 0.5, w: '90%', h: '88%',
        fill: { color: '111827' },
        line: { color: '3B82F6', width: 2 }
      });

      // Cover Title (Presentation)
      slide.addText(slideData.title || 'Presentation', {
        x: 1.0, y: 1.2, w: 8.0, h: 1.2,
        fontSize: 36, bold: true, color: '3B82F6',
        align: 'center', fontFace: 'Arial'
      });

      // Building Name Info Block
      slide.addText(`Name Of Building:\n${slideData.building_name || '___________________________'}`, {
        x: 1.0, y: 2.6, w: 8.0, h: 1.2,
        fontSize: 20, color: 'F3F4F6',
        align: 'center', fontFace: 'Arial'
      });

      // Work Name Info Block
      slide.addText(`Name Of Work:\n${slideData.work_name || '___________________________'}`, {
        x: 1.0, y: 4.0, w: 8.0, h: 1.2,
        fontSize: 20, color: 'F3F4F6',
        align: 'center', fontFace: 'Arial'
      });

    } else if (slideData.layout === 'title_one_image') {
      // 2. Title + 1 Image Slide
      slide.addText(slideData.title || 'Site Slide', {
        x: 0.5, y: 0.3, w: 9.0, h: 0.6,
        fontSize: 24, bold: true, color: 'F3F4F6',
        fontFace: 'Arial'
      });

      if (slideData.image_1) {
        const imagePath = path.join(__dirname, '..', slideData.image_1);
        if (fs.existsSync(imagePath)) {
          slide.addImage({ path: imagePath, x: 3.5, y: 1.1, w: 3.0, h: 4.2 });
        } else {
          slide.addText('[Image Missing]', { x: 3.5, y: 2.8, w: 3.0, h: 0.8, color: 'EF4444', fontSize: 18, align: 'center' });
        }
      } else {
        slide.addText('[No Image Uploaded]', { x: 3.5, y: 2.8, w: 3.0, h: 0.8, color: '9CA3AF', fontSize: 18, align: 'center' });
      }

    } else if (slideData.layout === 'title_two_images') {
      // 3. Title + 2 Images Slide
      slide.addText(slideData.title || 'Site Slide', {
        x: 0.5, y: 0.3, w: 9.0, h: 0.6,
        fontSize: 24, bold: true, color: 'F3F4F6',
        fontFace: 'Arial'
      });

      // Image 1 (Left)
      if (slideData.image_1) {
        const imagePath = path.join(__dirname, '..', slideData.image_1);
        if (fs.existsSync(imagePath)) {
          slide.addImage({ path: imagePath, x: 0.5, y: 1.5, w: 4.2, h: 3.15 });
        } else {
          slide.addText('[Image Missing]', { x: 1.0, y: 2.6, w: 3.0, h: 0.8, color: 'EF4444', fontSize: 16, align: 'center' });
        }
      } else {
        slide.addText('[No Image Uploaded]', { x: 1.0, y: 2.6, w: 3.0, h: 0.8, color: '9CA3AF', fontSize: 16, align: 'center' });
      }

      // Image 2 (Right)
      if (slideData.image_2) {
        const imagePath = path.join(__dirname, '..', slideData.image_2);
        if (fs.existsSync(imagePath)) {
          slide.addImage({ path: imagePath, x: 5.3, y: 1.5, w: 4.2, h: 3.15 });
        } else {
          slide.addText('[Image Missing]', { x: 6.0, y: 2.6, w: 3.0, h: 0.8, color: 'EF4444', fontSize: 16, align: 'center' });
        }
      } else {
        slide.addText('[No Image Uploaded]', { x: 6.0, y: 2.6, w: 3.0, h: 0.8, color: '9CA3AF', fontSize: 16, align: 'center' });
      }

    } else if (slideData.layout === 'title_before_after') {
      // 4. Before / After Split Slide
      slide.addText(slideData.title || 'Site Slide', {
        x: 0.5, y: 0.3, w: 9.0, h: 0.6,
        fontSize: 24, bold: true, color: 'F3F4F6',
        fontFace: 'Arial'
      });

      // BEFORE block (Left)
      slide.addText('BEFORE', { x: 0.5, y: 1.1, w: 4.2, h: 0.4, fontSize: 16, bold: true, color: 'EF4444', align: 'center', fontFace: 'Arial' });
      if (slideData.image_1) {
        const imagePath = path.join(__dirname, '..', slideData.image_1);
        if (fs.existsSync(imagePath)) {
          slide.addImage({ path: imagePath, x: 0.5, y: 1.6, w: 4.2, h: 3.15 });
        } else {
          slide.addText('[Before Image Missing]', { x: 1.0, y: 2.8, w: 3.0, h: 0.8, color: 'EF4444', fontSize: 16, align: 'center' });
        }
      } else {
        slide.addText('[No Image]', { x: 1.0, y: 2.8, w: 3.0, h: 0.8, color: '9CA3AF', fontSize: 16, align: 'center' });
      }

      // AFTER block (Right)
      slide.addText('AFTER', { x: 5.3, y: 1.1, w: 4.2, h: 0.4, fontSize: 16, bold: true, color: '10B981', align: 'center', fontFace: 'Arial' });
      if (slideData.image_2) {
        const imagePath = path.join(__dirname, '..', slideData.image_2);
        if (fs.existsSync(imagePath)) {
          slide.addImage({ path: imagePath, x: 5.3, y: 1.6, w: 4.2, h: 3.15 });
        } else {
          slide.addText('[After Image Missing]', { x: 6.0, y: 2.8, w: 3.0, h: 0.8, color: 'EF4444', fontSize: 16, align: 'center' });
        }
      } else {
        slide.addText('[No Image]', { x: 6.0, y: 2.8, w: 3.0, h: 0.8, color: '9CA3AF', fontSize: 16, align: 'center' });
      }
    } else if (slideData.layout === 'title_three_images') {
      // 5. Title + 3 Images Slide
      slide.addText(slideData.title || 'Site Slide', {
        x: 0.5, y: 0.3, w: 9.0, h: 0.6,
        fontSize: 24, bold: true, color: 'F3F4F6',
        fontFace: 'Arial'
      });

      // Image 1 (Left)
      if (slideData.image_1) {
        const imagePath = path.join(__dirname, '..', slideData.image_1);
        if (fs.existsSync(imagePath)) {
          slide.addImage({ path: imagePath, x: 0.5, y: 1.8, w: 2.7, h: 2.0 });
        } else {
          slide.addText('[Image Missing]', { x: 0.5, y: 2.5, w: 2.7, h: 0.8, color: 'EF4444', fontSize: 14, align: 'center' });
        }
      } else {
        slide.addText('[No Image Uploaded]', { x: 0.5, y: 2.5, w: 2.7, h: 0.8, color: '9CA3AF', fontSize: 14, align: 'center' });
      }

      // Image 2 (Middle)
      if (slideData.image_2) {
        const imagePath = path.join(__dirname, '..', slideData.image_2);
        if (fs.existsSync(imagePath)) {
          slide.addImage({ path: imagePath, x: 3.65, y: 1.8, w: 2.7, h: 2.0 });
        } else {
          slide.addText('[Image Missing]', { x: 3.65, y: 2.5, w: 2.7, h: 0.8, color: 'EF4444', fontSize: 14, align: 'center' });
        }
      } else {
        slide.addText('[No Image Uploaded]', { x: 3.65, y: 2.5, w: 2.7, h: 0.8, color: '9CA3AF', fontSize: 14, align: 'center' });
      }

      // Image 3 (Right)
      if (slideData.image_3) {
        const imagePath = path.join(__dirname, '..', slideData.image_3);
        if (fs.existsSync(imagePath)) {
          slide.addImage({ path: imagePath, x: 6.8, y: 1.8, w: 2.7, h: 2.0 });
        } else {
          slide.addText('[Image Missing]', { x: 6.8, y: 2.5, w: 2.7, h: 0.8, color: 'EF4444', fontSize: 14, align: 'center' });
        }
      } else {
        slide.addText('[No Image Uploaded]', { x: 6.8, y: 2.5, w: 2.7, h: 0.8, color: '9CA3AF', fontSize: 14, align: 'center' });
      }
    }
  }

  return await pptx.write('nodebuffer');
};
