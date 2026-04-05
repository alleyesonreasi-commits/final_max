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
  const lines = raw.split('\n').filter(l => l.trim());
  const headers = parseCSVLine(lines[0]);
  console.log('CSV headers found:', headers.join(', '));

  const records = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = parseCSVLine(lines[i]);
    if (vals.length < 2) continue;
    const obj = {};
    headers.forEach((h, idx) => { obj[h.trim()] = (vals[idx] || '').trim(); });
    records.push({
      recipe_name:     obj['RecipeName'] || obj['recipe_name'] || '',
      zone:            obj['Zone'] || obj['zone'] || null,
      is_foreign:      (obj['Is_Foreign'] || '').toLowerCase() === 'true',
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

  console.log(`Parsed ${records.length} recipes. Uploading to Supabase in batches of 200...`);

  const BATCH = 200;
  let done = 0;
  let failed = 0;

  for (let i = 0; i < records.length; i += BATCH) {
    const batch = records.slice(i, i + BATCH).filter(r => r.recipe_name);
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
      console.log(`  ✅ Uploaded ${done}/${records.length}`);
    } else {
      const err = await res.text();
      console.error(`  ❌ Batch ${i}-${i+BATCH} failed:`, err.substring(0, 100));
      failed += batch.length;
    }

    await new Promise(r => setTimeout(r, 200));
  }

  console.log(`\nDone! ${done} uploaded, ${failed} failed.`);
}

function parseCSVLine(line) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur);
  return result;
}

main().catch(console.error);
