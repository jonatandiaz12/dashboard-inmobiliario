import { convertM2ToV2, convertV2ToM2, calculateAveragePricePerM2, Property } from './logic';
import * as fs from 'fs';
import * as path from 'path';

// 1. Test Conversions
console.log('--- Conversion Tests ---');
const testM2 = 100;
const testV2 = 143.1;
console.log(`${testM2} m2 = ${convertM2ToV2(testM2)} v2 (Expected: ${testV2})`);
console.log(`${testV2} v2 = ${convertV2ToM2(testV2)} m2 (Expected: ${testM2})`);

// 2. Test Data Loading and Calculation
console.log('\n--- Data & Calculation Tests ---');
try {
    const dataPath = path.join(__dirname, 'data.json');
    const rawData = fs.readFileSync(dataPath, 'utf-8');
    const properties: Property[] = JSON.parse(rawData);

    console.log(`Loaded ${properties.length} properties.`);

    // Test Average Price Calculation
    const averagePrice = calculateAveragePricePerM2(properties);
    console.log(`Average Price per m2 (All Properties): ${averagePrice}`);

    // Filter for Zona 10
    const zona10Props = properties.filter((p: any) => p.zona === 'Zona 10');
    const avgZona10 = calculateAveragePricePerM2(zona10Props);
    console.log(`Average Price per m2 (Zona 10): ${avgZona10}`);

    // Filter for Zona 16
    const zona16Props = properties.filter((p: any) => p.zona === 'Zona 16');
    const avgZona16 = calculateAveragePricePerM2(zona16Props);
    console.log(`Average Price per m2 (Zona 16): ${avgZona16}`);

} catch (error) {
    console.error('Error reading or processing data:', error);
}
