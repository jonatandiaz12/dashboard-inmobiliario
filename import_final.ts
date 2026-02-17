import * as fs from 'fs';
import * as path from 'path';
import { parse } from 'csv-parse/sync';
import { convertM2ToV2 } from './logic.ts';

// --- Types ---
interface CSVRow {
    'Tipo de inmueble': string;
    'M^2 tierra': string;
    'M^2 construcción': string;
    'Valor unitario tierra': string;
    ' Valor unitario construcción ': string;
    ' TOTAL ': string;
    'Km o Zona': string;
    'Ciudad o Municipio ': string;
    'Dirección': string;
    [key: string]: string;
}

interface ProcessedProperty {
    tipo: 'casa' | 'apartamento';
    estado: 'venta';
    precio: number;
    moneda: 'GTQ';
    area_terreno_m2: number;
    area_construccion_m2: number;
    area_terreno_v2: number;
    ubicacion_kilometro: number | null;
    zona_nombre: string;
    municipio_nombre: string;
    referencia_especifica: string | null;
    direccion_exacta?: string;
    latitud?: number;
    longitud?: number;
    validation_error?: string;
}

// --- Helpers ---
function parseCurrency(val: string): number {
    if (!val) return 0;
    // Remove 'GTQ', 'Q', ',', and trim
    const clean = val.replace(/GTQ/g, '').replace(/Q/g, '').replace(/,/g, '').trim();
    if (clean === '-' || clean === '') return 0;
    return parseFloat(clean);
}

function parseNumber(val: string): number {
    if (!val) return 0;
    return parseFloat(val);
}

// --- Geocoding ---
const GOOGLE_API_KEY = 'AIzaSyCD1gn1taJrtXgxTcZw_xhuakiExuIugo4'; // Hardcoded from .env.local

async function geocodeAddress(address: string, retryWithMuni: string | null = null): Promise<{ lat: number, lng: number } | null> {
    if (!address) return null;

    const baseUrl = 'https://maps.googleapis.com/maps/api/geocode/json';
    const cleanAddress = address.replace(/[\n\r]+/g, ' ').trim();
    // Allow more potential matches by not strictly bounding components, but user asked for specific combination.
    // Address format: [Dirección] + [Km o Zona] + [Ciudad o Municipio] + 'Guatemala'

    const url = `${baseUrl}?address=${encodeURIComponent(cleanAddress)}&key=${GOOGLE_API_KEY}`;

    try {
        const response = await fetch(url);
        const data = await response.json();

        if (data.status === 'OK' && data.results.length > 0) {
            console.log(`Geocoding SUCCESS: ${cleanAddress}`);
            const location = data.results[0].geometry.location;
            return { lat: location.lat, lng: location.lng };
        } else if (retryWithMuni) {
            console.warn(`Geocoding retry for "${cleanAddress}" (Status: ${data.status}) -> Using Muni: "${retryWithMuni}"`);
            return geocodeAddress(retryWithMuni + ', Guatemala');
        } else {
            console.error(`Geocoding FAILED: "${cleanAddress}" - Status: ${data.status} - Error: ${data.error_message || ''}`);
            return null;
        }
    } catch (error: any) {
        console.error(`Geocoding network error: ${error.message || error}`);
        return null;
    }
}

// --- Main ---
async function main() {
    console.log('--- Starting Import Process with Geocoding ---');
    const csvPath = path.join(process.cwd(), 'propiedades.csv');
    const fileContent = fs.readFileSync(csvPath, 'utf-8');

    const records: CSVRow[] = parse(fileContent, {
        columns: true,
        skip_empty_lines: true,
        delimiter: ';',
        bom: true,
        trim: true
    });

    console.log(`Read ${records.length} records.`);

    // DEBUG: Limit records to test API
    // const recordsToProcess = records.slice(0, 20); 
    const recordsToProcess = records; // Use full for production
    // Wait, let's stick to full but with better logs, if it fails I'll see why.

    // ... rest of setup ...
    if (records.length > 0) {
        console.log('Sample Keys:', Object.keys(records[0]));
    }

    const validProps: ProcessedProperty[] = [];
    const inconsistencies: any[] = [];
    let successCount = 0;
    let geocodedCount = 0;

    for (let i = 0; i < recordsToProcess.length; i++) {
        const row = recordsToProcess[i];

        // Optional Delay to avoid rate limiting if processing many
        // await new Promise(r => setTimeout(r, 100)); 

        try {
            if (!row['Tipo de inmueble']) continue;

            const tipoRaw = row['Tipo de inmueble'].toLowerCase();
            let mappedTipo: 'casa' | 'apartamento' = 'casa';
            if (tipoRaw.includes('apartamento')) mappedTipo = 'apartamento';

            // Map possible keys just in case. 
            // Based on CSV inspection: ' TOTAL ' -> 'TOTAL' (if trimmed)
            const getCol = (colName: string) => row[colName] || row[colName.trim()];

            const areaTierra = parseNumber(getCol('M^2 tierra'));
            const areaConst = parseNumber(getCol('M^2 construcción'));

            const valorUnitTierra = parseCurrency(getCol('Valor unitario tierra'));
            const valorUnitConst = parseCurrency(getCol('Valor unitario construcción')); // Likely trimmed from ' Valor unitario construcción '

            // If getCol returns undefined, try original spaced key if parser didn't trim it (but we set trim:true)
            const totalDeclarado = parseCurrency(getCol('TOTAL') || row[' TOTAL ']);

            // console.log(`Procesando: ${mappedTipo} en ${row['Km o Zona']} - Precio detectado: ${totalDeclarado}`);

            // Conversion
            const areaV2 = convertM2ToV2(areaTierra);

            // Validation
            // Logic: (AreaTierra * ValUnitTierra) + (AreaConst * ValUnitConst) ~= Total
            // Note: Sometimes Total might be calculated differently if logic varies, but user specified this logic.
            const calculatedTotal = (areaTierra * valorUnitTierra) + (areaConst * valorUnitConst);
            const diff = Math.abs(calculatedTotal - totalDeclarado);
            const isValid = diff < 5.0; // Allow small rounding margin (e.g. 5 GTQ)

            if (!isValid) {
                inconsistencies.push({
                    row: i + 2, // Excel row approx
                    calculated: calculatedTotal,
                    declared: totalDeclarado,
                    diff: diff.toFixed(2),
                    inmueble: mappedTipo
                });
                // We SKIP invalid rows as per typical integrity requirement, or keep them?
                // User asked "si encontraste alguna inconsistencia". Implies report them.
                // User asked "cuántas propiedades se importaron con éxito". Implies filtering.
                continue;
            }

            // Geography & Geocoding
            const rawLoc = row['Km o Zona'] || '';
            const rawMuni = row['Ciudad o Municipio '] || '';
            const rawDir = row['Dirección'] || ''; // New field

            let ubicacion_kilometro: number | null = null;
            let zona_nombre = rawLoc.trim();

            if (rawLoc.toLowerCase().includes('km')) {
                const matches = rawLoc.match(/km\.?\s*([\d\.]+)/i);
                if (matches && matches[1]) {
                    ubicacion_kilometro = parseFloat(matches[1]);
                }
            }

            // Construct Search String
            // [Dirección] + [Km o Zona] + [Ciudad o Municipio] + 'Guatemala'
            let addressToGeocode = `${rawDir} ${rawLoc} ${rawMuni} Guatemala`.replace(/\s+/g, ' ').trim();

            // Fallback Address (Muni level)
            let fallbackAddress = `${rawMuni} Guatemala`;

            let coords = await geocodeAddress(addressToGeocode, fallbackAddress);

            if (coords) {
                geocodedCount++;
            } else {
                // Final fallback if everything fails, use random jitter near default center?
                // For now, let's leave them 0 or null, or reuse previous mock logic if strictly needed?
                // User asked to "posicionar cada propiedad de forma exacta".
                // If fails, we might still want the property in the list.
                // We'll define coords as {0,0} or roughly center if failure.
                coords = { lat: 14.6349, lng: -90.5069 }; // Default
            }

            // Success
            successCount++;
            validProps.push({
                tipo: mappedTipo,
                estado: 'venta',
                precio: totalDeclarado,
                moneda: 'GTQ',
                area_terreno_m2: areaTierra,
                area_construccion_m2: areaConst,
                area_terreno_v2: areaV2,
                ubicacion_kilometro,
                zona_nombre,
                municipio_nombre: rawMuni.trim(), // Use raw muni for now
                direccion_exacta: rawDir.trim(), // Store mapped direction
                referencia_especifica: null,
                latitud: coords.lat,
                longitud: coords.lng
            });

        } catch (err) {
            console.error(`Error on row ${i + 2}:`, err);
        }
    }

    console.log(`\nImport Summary:`);
    console.log(`Total Records Read: ${records.length}`);
    console.log(`Successfully Processed: ${successCount}`);
    console.log(`Successfully Geocoded (Exact or Fallback): ${geocodedCount}`);

    // Write JSON file for frontend
    const outputDir = path.join(process.cwd(), 'data');
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir);
    }
    const outputPath = path.join(outputDir, 'real_properties.json');

    // We already have lat/lng in validProps now
    // Just map to add ID if needed
    const finalData = validProps.map((p, index) => ({
        id: index + 1,
        ...p,
        zona: p.zona_nombre // Compat
    }));

    fs.writeFileSync(outputPath, JSON.stringify(finalData, null, 2), 'utf-8');
    console.log(`Saved ${finalData.length} records to ${outputPath}`);
}

main().catch(console.error);
