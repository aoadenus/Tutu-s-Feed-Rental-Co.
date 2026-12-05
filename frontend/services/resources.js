const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const multer = require('multer');

const configs = {
  customers: {
    singular: 'Customer', title: 'Customers',
    name: row => `${row.firstname} ${row.lastname}`,
    fields: [
      { key: 'firstname', label: 'First name', required: true, max: 50 },
      { key: 'lastname', label: 'Last name', required: true, max: 50 },
      { key: 'email', label: 'Email', type: 'email', required: true, max: 100 }
    ],
    columns: [{ key: 'name', label: 'Name' }, { key: 'email', label: 'Email' }]
  },
  categories: {
    singular: 'Category', title: 'Categories',
    name: row => row.categoryname,
    fields: [
      { key: 'categoryname', label: 'Category name', required: true, max: 50 },
      { key: 'description', label: 'Description', type: 'textarea', max: 255 }
    ],
    columns: [{ key: 'name', label: 'Category' }, { key: 'description', label: 'Description' }]
  },
  equipment: {
    singular: 'Equipment', title: 'Equipment',
    name: row => row.equipmentname,
    fields: [
      { key: 'equipmentname', label: 'Equipment name', required: true, max: 100 },
      { key: 'categoryid', label: 'Category', type: 'category', required: true },
      { key: 'dailyrate', label: 'Daily rate ($)', type: 'number', required: true, min: 0, max: 99999999.99, step: '0.01' },
      { key: 'quantityavailable', label: 'Available quantity', type: 'number', required: true, min: 0, max: 4294967295, step: '1' }
    ],
    columns: [{ key: 'name', label: 'Equipment' }, { key: 'categoryname', label: 'Category' }, { key: 'dailyrate', label: 'Daily rate' }, { key: 'quantityavailable', label: 'Available' }]
  }
};

const equipmentImages = new Map([
  ['Compact Tractor (25 HP)', 'compact-tractor-25hp.jpg'],
  ['Utility Loader', 'utility-loader.jpg'],
  ['Rear-Tine Tiller', 'rear-tine-tiller.jpg'],
  ['Cultivator', 'cultivator.jpg'],
  ['Core Lawn Aerator', 'core-lawn-aerator.jpg'],
  ['Hydraulic Log Splitter', 'hydraulic-log-splitter.jpg'],
  ['Post Hole Auger', 'post-hole-auger.jpg'],
  ['Walk-Behind Trencher', 'walk-behind-trencher.jpg'],
  ['Portable Water Pump', 'portable-water-pump.jpg'],
  ['Garden Hose, 100 ft', 'garden-hose-100ft.webp'],
  ['Wheelbarrow', 'wheelbarrow.jpg'],
  ['Steel Garden Rake', 'steel-garden-rake.jpg'],
  ['Layer Feed, 50 lb Bag', 'layer-feed-50lb.jpg'],
  ['Cattle Feed, 50 lb Bag', 'cattle-feed-50lb.jpg'],
  ['Livestock Water Trough', 'livestock-water-trough.jpg'],
  ['Portable Fence Panel', 'portable-fence-panel.jpg'],
  ['Organic Compost, 1 cu ft', 'organic-compost-1cuft.jpg'],
  ['Balanced Fertilizer, 20 lb Bag', 'balanced-fertilizer-20lb.jpg'],
  ['Winter Rye Cover Crop Seed', 'winter-rye-seed.jpg'],
  ['Vegetable Seed Variety Pack', 'vegetable-seed-pack.jpg'],
  ['Seed Starting Tray, 72 Cells', 'seed-tray-72-cell.jpg'],
  ['Nursery Pot, 5 Gallon', 'nursery-pot-5gal.jpg'],
  ['Work Gloves, Heavy Duty', 'heavy-duty-work-gloves.jpg'],
  ['Small Engine Oil, 1 Quart', 'small-engine-oil-1qt.jpg']
]);

const imageDirectory = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'public', 'images', 'equipment');
const imageTypes = {
  'image/jpeg': { extension: 'jpg', matches: buffer => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff },
  'image/png': { extension: 'png', matches: buffer => buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  'image/webp': { extension: 'webp', matches: buffer => buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP' }
};
const uploadLimit = 5 * 1024 * 1024;
const extensions = Object.values(imageTypes).map(type => type.extension);

class UnsupportedImageTypeError extends Error {
  constructor() {
    super('Upload a JPEG, PNG, or WebP image.');
    this.name = 'UnsupportedImageTypeError';
  }
}

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: uploadLimit, files: 1 },
  fileFilter(req, file, callback) {
    if (!imageTypes[file.mimetype]) return callback(new UnsupportedImageTypeError());
    callback(null, true);
  }
});

function uploadEquipmentImage(req, res, next) {
  imageUpload.single('image')(req, res, error => {
    if (!error) return next();
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).render('error', { title: 'Image upload failed', message: 'Images must be 5 MB or smaller.' });
    }
    if (error instanceof multer.MulterError || error instanceof UnsupportedImageTypeError) {
      return res.status(400).render('error', { title: 'Image upload failed', message: error.message });
    }
    next(error);
  });
}

function imageTypeFor(file) {
  if (!file || !Buffer.isBuffer(file.buffer)) return null;
  const type = imageTypes[file.mimetype];
  return type && type.matches(file.buffer) ? type : null;
}

function equipmentFileName(id, extension) {
  if (!/^[1-9]\d*$/.test(String(id)) || !extensions.includes(extension)) {
    throw new Error('Invalid equipment image destination.');
  }
  return `equipment-${id}.${extension}`;
}

function uploadedImage(id) {
  let latest = null;
  for (const extension of extensions) {
    const filePath = path.join(imageDirectory, equipmentFileName(id, extension));
    try {
      const stats = fs.statSync(filePath);
      if (stats.isFile() && (!latest || stats.mtimeMs > latest.modified)) {
        latest = { path: filePath, extension, modified: stats.mtimeMs };
      }
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  if (!latest) return null;
  const contentType = Object.keys(imageTypes).find(type => imageTypes[type].extension === latest.extension);
  return { path: latest.path, extension: latest.extension, contentType };
}

async function saveEquipmentImage(id, file) {
  const type = imageTypeFor(file);
  if (!type) throw new UnsupportedImageTypeError();
  await fs.promises.mkdir(imageDirectory, { recursive: true });

  const filename = equipmentFileName(id, type.extension);
  const destination = path.join(imageDirectory, filename);
  const temporary = path.join(imageDirectory, `.${filename}.${crypto.randomBytes(12).toString('hex')}.tmp`);
  try {
    await fs.promises.writeFile(temporary, file.buffer, { flag: 'wx' });
    await fs.promises.rename(temporary, destination);
    for (const extension of extensions) {
      if (extension === type.extension) continue;
      try {
        await fs.promises.unlink(path.join(imageDirectory, equipmentFileName(id, extension)));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
  } catch (error) {
    try {
      await fs.promises.unlink(temporary);
    } catch (cleanupError) {
      if (cleanupError.code !== 'ENOENT') console.error('Unable to remove temporary equipment image:', cleanupError.message);
    }
    throw error;
  }
}

async function removeEquipmentImages(id) {
  for (const extension of extensions) {
    try {
      await fs.promises.unlink(path.join(imageDirectory, equipmentFileName(id, extension)));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
}

function imageFor(name, id) {
  if (id != null) {
    const upload = uploadedImage(id);
    if (upload) return `/images/equipment/${path.basename(upload.path)}`;
  }
  const image = equipmentImages.get(name);
  return image ? `/images/${image}` : '/images/equipment-default.svg';
}

module.exports = {
  configs, imageFor, imageTypeFor, removeEquipmentImages,
  saveEquipmentImage, uploadEquipmentImage, imageDirectory
};
