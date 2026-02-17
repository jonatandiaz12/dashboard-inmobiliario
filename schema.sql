-- Create ENUM types
CREATE TYPE tipo_propiedad AS ENUM ('casa', 'apartamento');
CREATE TYPE estado_propiedad AS ENUM ('venta', 'renta');
CREATE TYPE tipo_moneda AS ENUM ('GTQ', 'USD');

-- Create Tables

-- 1. Departamentos
CREATE TABLE departamentos (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE
);

-- 2. Municipios (Belongs to Departamento)
CREATE TABLE municipios (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    departamento_id INTEGER NOT NULL REFERENCES departamentos(id) ON DELETE CASCADE,
    UNIQUE(nombre, departamento_id)
);

-- 3. Ciudades (Belongs to Municipio)
-- Note: In some contexts hierarchies might be simpler, but adhering to Dept > Muni > Ciudad > Zona
CREATE TABLE ciudades (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    municipio_id INTEGER NOT NULL REFERENCES municipios(id) ON DELETE CASCADE,
    UNIQUE(nombre, municipio_id)
);

-- 4. Zonas (Belongs to Ciudad)
CREATE TABLE zonas (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL, -- e.g., "Zona 10"
    ciudad_id INTEGER NOT NULL REFERENCES ciudades(id) ON DELETE CASCADE,
    UNIQUE(nombre, ciudad_id)
);

-- 5. Propiedades
CREATE TABLE propiedades (
    id SERIAL PRIMARY KEY,
    zona_id INTEGER NOT NULL REFERENCES zonas(id) ON DELETE RESTRICT,
    tipo tipo_propiedad NOT NULL,
    estado estado_propiedad NOT NULL,
    precio DECIMAL(18, 2) NOT NULL,
    moneda tipo_moneda NOT NULL,
    area_terreno_m2 DECIMAL(10, 2), -- Area in square meters
    area_construccion_m2 DECIMAL(10, 2), -- Construction area in square meters
    latitud DECIMAL(9, 6),
    longitud DECIMAL(9, 6),
    direccion_exacta TEXT,
    referencia_especifica TEXT,
    area_terreno_v2 DECIMAL(10, 2), -- Calculated field
    ubicacion_kilometro DECIMAL(5, 2), -- Extracted from "Km"
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX idx_propiedades_zona ON propiedades(zona_id);
CREATE INDEX idx_propiedades_precio ON propiedades(precio);
CREATE INDEX idx_zonas_ciudad ON zonas(ciudad_id);
