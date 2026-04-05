const fs = require('fs');
const path = require('path');

async function main() {
  const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
  const SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;

  if (!SUPABASE_URL || !SERVICE_KEY) {
    console.error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_KEY in environment');
    process.exit(1);
  }

  const csvPath = path.join(process.cwd(), 'temp', 'recipes.csv');
  if (!fs.existsSync(csvPath)) {
    console.error('temp/recipes.csv not found. Upload it first.');
    process.exit(1);
  }

  const raw = fs.readFileSync(csvPath, 'utf-8');
  const rows = parseCSV(raw);
  const headers = rows[0];
  console.log('CSV headers found:', headers.join(', '));

  const records = [];
  for (let i = 1; i < rows.length; i++) {
    const vals = rows[i];
    if (vals.length < 2) continue;
    const obj = {};
    headers.forEach((h, idx) => { obj[h.trim()] = (vals[idx] || '').trim(); });

    const isForeignVal = (obj['Is_Foreign'] || '').toUpperCase();
    records.push({
      recipe_name:     obj['RecipeName'] || obj['recipe_name'] || '',
      zone:            obj['Zone'] || obj['zone'] || null,
      is_foreign:      isForeignVal === 'YES' || isForeignVal === 'TRUE' || isForeignVal === '1',
      cuisine:         obj['Cuisine'] || obj['cuisine'] || null,
      course:          obj['Course'] || obj['course'] || null,
      diet:            obj['Diet'] || obj['diet'] || null,
      total_time_mins: parseInt(obj['TotalTimeInMins'] || obj['total_time_mins']) || null,
      servings:        parseInt(obj['Servings'] || obj['servings']) || null,
      ingredients:     obj['Ingredients'] || obj['ingredients'] || null,
      instructions:    obj['Instructions'] || obj['instructions'] || null,
      url:             obj['URL'] || obj['url'] || null,
    });
  }

  const valid = records.filter(r => r.recipe_name);
  console.log(`Parsed ${rows.length - 1} data rows, ${valid.length} with recipe_name.`);

  if (valid.length < 100) {
    console.error('Too few valid records — aborting to prevent bad upload.');
    process.exit(1);
  }

  console.log('Sample records:');
  for (let i = 0; i < Math.min(3, valid.length); i++) {
    console.log(`  [${i}] ${valid[i].recipe_name} | zone=${valid[i].zone} | foreign=${valid[i].is_foreign} | cuisine=${valid[i].cuisine}`);
  }

  console.log(`\nUploading ${valid.length} recipes to Supabase in batches of 200...`);

  const BATCH = 200;
  let done = 0;
  let failed = 0;

  for (let i = 0; i < valid.length; i += BATCH) {
    const batch = valid.slice(i, i + BATCH);
    const body = JSON.stringify(batch);

    const res = await fetch(`${SUPABASE_URL}/rest/v1/recipes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SERVICE_KEY,
        'Authorization': `Bearer ${SERVICE_KEY}`,
        'Prefer': 'return=minimal',
      },
      body,
    });

    if (res.ok) {
      done += batch.length;
      console.log(`  ✅ Uploaded ${done}/${valid.length}`);
    } else {
      const err = await res.text();
      console.error(`  ❌ Batch ${i}-${i+BATCH} failed:`, err.substring(0, 200));
      failed += batch.length;
    }

    await new Promise(r => setTimeout(r, 200));
  }

  console.log(`\nDone! ${done} uploaded, ${failed} failed.`);
}

function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  let i = 0;

  while (i < text.length) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < text.length && text[i + 1] === '"') {
          cell += '"';
          i += 2;
        } else {
          inQuotes = false;
          i++;
        }
      } else {
        cell += ch;
        i++;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
        i++;
      } else if (ch === ',') {
        row.push(cell);
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell);
        cell = '';
        if (ch === '\r' && i + 1 < text.length && text[i + 1] === '\n') {
          i++;
        }
        if (row.length > 1 || (row.length === 1 && row[0].trim())) {
          rows.push(row);
        }
        row = [];
        i++;
      } else {
        cell += ch;
        i++;
      }
    }
  }

  if (cell || row.length > 0) {
    row.push(cell);
    if (row.length > 1 || (row.length === 1 && row[0].trim())) {
      rows.push(row);
    }
  }

  return rows;
}

main().catch(console.error);
