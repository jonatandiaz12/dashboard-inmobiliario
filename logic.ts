export interface Property {
    id: number;
    zona: string;
    tipo: 'casa' | 'apartamento';
    estado: 'venta' | 'renta';
    precio: number;
    moneda: 'GTQ' | 'USD';
    area_terreno_m2: number;
    area_construccion_m2: number;
    latitud: number;
    longitud: number;
    referencia_especifica?: string;
    ubicacion_kilometro?: number;
    municipio_nombre?: string;
    direccion_exacta?: string;
}

const CONVERSION_FACTOR_M2_TO_V2 = 1.431;

/**
 * Converts Square Meters (m2) to Varas Cuadradas (v2)
 */
export function convertM2ToV2(m2: number): number {
    return Number((m2 * CONVERSION_FACTOR_M2_TO_V2).toFixed(4));
}

/**
 * Converts Varas Cuadradas (v2) to Square Meters (m2)
 */
export function convertV2ToM2(v2: number): number {
    return Number((v2 / CONVERSION_FACTOR_M2_TO_V2).toFixed(4));
}

/**
 * Calculates the average price per square meter for a list of properties.
 * Note: This function assumes the caller handles currency normalization if mixed currencies are present.
 * For this example, we calculate based on the raw number provided.
 * 
 * @param properties List of Property objects
 * @returns Average price per m2, formatted to 2 decimal places
 */
export function calculateAveragePricePerM2(properties: Property[]): number {
    if (properties.length === 0) return 0;

    let totalPricePerM2 = 0;
    let count = 0;

    for (const prop of properties) {
        if (prop.area_terreno_m2 > 0) {
            const pricePerM2 = prop.precio / prop.area_terreno_m2;
            totalPricePerM2 += pricePerM2;
            count++;
        }
    }

    if (count === 0) return 0;

    return Number((totalPricePerM2 / count).toFixed(2));
}
