'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { GoogleMap, LoadScript, Polygon, Marker, InfoWindow } from '@react-google-maps/api';
import { Property, calculateAveragePricePerM2, convertM2ToV2 } from '../logic';

interface MapDashboardProps {
    properties: Property[];
    apiKey: string;
}

const containerStyle = {
    width: '100%',
    height: '100vh'
};

const center = {
    lat: 14.6349, // Guatemala City
    lng: -90.5069
};

// Define Polygon Paths for Zonas (Approximate)
const ZONA_PATHS: Record<string, { lat: number; lng: number }[]> = {
    'Zona 10': [
        { lat: 14.614, lng: -90.525 },
        { lat: 14.614, lng: -90.500 },
        { lat: 14.590, lng: -90.500 },
        { lat: 14.590, lng: -90.525 },
    ],
    'Zona 16': [
        { lat: 14.630, lng: -90.490 },
        { lat: 14.630, lng: -90.470 },
        { lat: 14.600, lng: -90.470 },
        { lat: 14.600, lng: -90.490 },
    ],
    // Default fallback for others used in data if needed, or stick to requested 10/16 plus others if desired.
    // User asked for 10, 14, 16. I'll add 14 as well.
    'Zona 14': [
        { lat: 14.590, lng: -90.530 },
        { lat: 14.590, lng: -90.510 },
        { lat: 14.570, lng: -90.510 },
        { lat: 14.570, lng: -90.530 },
    ]
};

export default function MapDashboard({ properties, apiKey }: MapDashboardProps) {
    const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
    const [selectedZone, setSelectedZone] = useState<string | null>(null); // For stats/heatmap context
    const [filterType, setFilterType] = useState<'venta' | 'renta' | 'all'>('all');

    // Dynamic Filter State
    const [zoneFilter, setZoneFilter] = useState<string>('all');
    const [muniFilter, setMuniFilter] = useState<string>('all');

    // Extract Unique Options
    const uniqueZones = useMemo(() => {
        const zones = new Set(properties.map(p => p.zona).filter(Boolean));
        return Array.from(zones).sort();
    }, [properties]);

    const uniqueMunis = useMemo(() => {
        const munis = new Set(properties.map(p => p.municipio_nombre || 'Desconocido').filter(Boolean));
        return Array.from(munis).sort();
    }, [properties]);

    // Filter properties
    const filteredProperties = useMemo(() => {
        return properties.filter(p => {
            const matchType = filterType === 'all' || p.estado === filterType;
            const matchZone = zoneFilter === 'all' || p.zona === zoneFilter;
            const matchMuni = muniFilter === 'all' || (p.municipio_nombre || 'Desconocido') === muniFilter;
            return matchType && matchZone && matchMuni;
        });
    }, [properties, filterType, zoneFilter, muniFilter]);

    // Calculate Zone Stats
    const zoneStats = useMemo(() => {
        const stats: Record<string, number> = {};
        for (const zoneName of uniqueZones) {
            const zoneProps = properties.filter((p: any) => p.zona === zoneName);
            stats[zoneName] = calculateAveragePricePerM2(zoneProps);
        }
        return stats;
    }, [properties, uniqueZones]);

    const getZoneColor = useCallback((avgPrice: number) => {
        if (!avgPrice || avgPrice === 0) return '#888888';
        if (avgPrice < 1000) return '#00FF00';
        if (avgPrice < 2500) return '#FFFF00';
        return '#FF0000';
    }, []);

    return (
        <div className="flex flex-col-reverse md:flex-row h-screen w-full">
            {/* Sidebar */}
            <aside className="w-full md:w-80 h-[40vh] md:h-full bg-white dark:bg-gray-900 p-4 shadow-lg overflow-y-auto z-10 flex flex-col">
                <h1 className="text-2xl font-bold mb-4 text-gray-800 dark:text-white">Data Inmobiliaria</h1>

                {/* Main Filters */}
                <div className="flex gap-2 mb-4">
                    <button onClick={() => setFilterType('venta')} className={`px-3 py-1 rounded text-sm ${filterType === 'venta' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700'}`}>Venta</button>
                    <button onClick={() => setFilterType('renta')} className={`px-3 py-1 rounded text-sm ${filterType === 'renta' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700'}`}>Renta</button>
                    <button onClick={() => setFilterType('all')} className={`px-3 py-1 rounded text-sm ${filterType === 'all' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700'}`}>Todos</button>
                </div>

                {/* Dropdown Filters */}
                <div className="space-y-3 mb-6">
                    <div>
                        <label className="block text-xs font-semibold text-gray-500 mb-1">Filtrar por Zona</label>
                        <select
                            value={zoneFilter}
                            onChange={(e) => setZoneFilter(e.target.value)}
                            className="w-full p-2 text-sm border rounded bg-white dark:bg-gray-800 dark:border-gray-700"
                        >
                            <option value="all">Todas las Zonas</option>
                            {uniqueZones.map(z => <option key={z} value={z}>{z}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-gray-500 mb-1">Filtrar por Municipio</label>
                        <select
                            value={muniFilter}
                            onChange={(e) => setMuniFilter(e.target.value)}
                            className="w-full p-2 text-sm border rounded bg-white dark:bg-gray-800 dark:border-gray-700"
                        >
                            <option value="all">Todos los Municipios</option>
                            {uniqueMunis.map(m => <option key={m} value={m}>{m}</option>)}
                        </select>
                    </div>
                </div>

                {selectedProperty && (
                    <div className="bg-gray-100 dark:bg-gray-800 p-4 rounded-lg mb-4">
                        <h2 className="text-lg font-semibold mb-2">{selectedProperty.tipo.toUpperCase()}</h2>
                        <p className="text-sm text-gray-500 mb-2">{selectedProperty.direccion_exacta || selectedProperty.zona}</p>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                            <span className="font-medium">Precio:</span> <span>{selectedProperty.moneda} {selectedProperty.precio.toLocaleString()}</span>
                            <span className="font-medium">Ref:</span> <span className="truncate" title={selectedProperty.referencia_especifica || ''}>{selectedProperty.referencia_especifica || 'N/A'}</span>
                            <span className="font-medium">Área T:</span> <span>{selectedProperty.area_terreno_m2} m²</span>
                            <span className="font-medium">Área C:</span> <span>{selectedProperty.area_construccion_m2} m²</span>
                        </div>
                        <button className="mt-3 text-xs text-blue-500 hover:underline w-full text-left" onClick={() => setSelectedProperty(null)}>Cerrar Detalle</button>
                    </div>
                )}

                <div className="flex-1 overflow-auto">
                    <h3 className="text-sm font-semibold mb-2 sticky top-0 bg-white dark:bg-gray-900 py-2">Propiedades ({filteredProperties.length})</h3>
                    <ul className="space-y-2">
                        {filteredProperties.slice(0, 100).map(p => (
                            <li key={p.id} className="text-xs cursor-pointer hover:bg-blue-50 dark:hover:bg-gray-800 p-2 rounded border-l-2 border-transparent hover:border-blue-500 transition-colors"
                                onClick={() => setSelectedProperty(p)}>
                                <div className="font-bold text-gray-700 dark:text-gray-200">{p.zona}</div>
                                <div className="flex justify-between text-gray-500">
                                    <span>{p.tipo}</span>
                                    <span>{p.moneda} {p.precio.toLocaleString()}</span>
                                </div>
                            </li>
                        ))}
                        {filteredProperties.length > 100 && <li className="text-xs text-center text-gray-400 py-2">Mostrando primeros 100...</li>}
                    </ul>
                </div>
            </aside>

            {/* Map */}
            <div className="flex-1 relative">
                <LoadScript googleMapsApiKey={apiKey}>
                    <GoogleMap mapContainerStyle={containerStyle} center={center} zoom={13}>
                        {Object.entries(ZONA_PATHS).map(([name, path]) => (
                            <Polygon key={name} paths={path}
                                options={{
                                    fillColor: getZoneColor(zoneStats[name]),
                                    fillOpacity: 0.2,
                                    strokeColor: getZoneColor(zoneStats[name]),
                                    strokeOpacity: 0.8,
                                    strokeWeight: 2,
                                    clickable: true
                                }}
                                onClick={() => {
                                    setZoneFilter(name === zoneFilter ? 'all' : name);
                                }}
                            />
                        ))}
                        {filteredProperties.map(prop => (
                            prop.latitud && prop.longitud && (
                                <Marker
                                    key={prop.id}
                                    position={{ lat: prop.latitud, lng: prop.longitud }}
                                    onClick={() => setSelectedProperty(prop)}
                                />
                            )
                        ))}

                        {selectedProperty && selectedProperty.latitud && selectedProperty.longitud && (
                            <InfoWindow
                                position={{ lat: selectedProperty.latitud, lng: selectedProperty.longitud }}
                                onCloseClick={() => setSelectedProperty(null)}
                            >
                                <div className="p-2 max-w-xs">
                                    <h3 className="font-bold text-sm mb-1">{selectedProperty.direccion_exacta || selectedProperty.zona}</h3>
                                    <p className="text-xs mb-1">{selectedProperty.tipo} - {selectedProperty.moneda} {selectedProperty.precio.toLocaleString()}</p>
                                    <p className="text-xs text-gray-500">{selectedProperty.municipio_nombre}</p>
                                </div>
                            </InfoWindow>
                        )}
                    </GoogleMap>
                </LoadScript>
            </div>
        </div>
    );
}
