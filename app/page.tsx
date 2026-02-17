import React from 'react';
import MapDashboard from '../components/MapDashboard';
import fs from 'fs';
import path from 'path';
import { Property } from '../logic';

async function getProperties(): Promise<Property[]> {
    try {
        const filePath = path.join(process.cwd(), 'data/real_properties.json');

        // Check if file exists
        if (!fs.existsSync(filePath)) {
            console.warn('Warning: real_properties.json not found. Returning empty array.');
            return [];
        }

        const fileContents = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(fileContents);
    } catch (error) {
        console.error('Error loading properties:', error);
        return [];
    }
}

export default async function Home() {
    const properties = await getProperties();
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '';

    if (!apiKey) {
        console.warn('Warning: NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not set');
    }

    return (
        <main className="min-h-screen flex flex-col">
            <MapDashboard properties={properties} apiKey={apiKey} />
        </main>
    );
}
