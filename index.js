import express from 'express';
import fetch from 'node-fetch';
import mysql from 'mysql2/promise';
import cors from 'cors';

const app = express();
const port = 4000;

app.use(cors());
app.use(express.json());

// Configuración de la base de datos
const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'pokemon_db'
};

// Middleware para verificar token
const checkToken = (req, res, next) => {
  const token = req.headers['x-api-token'];
  if (token !== 'mi_token_123') {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
};

// Obtener Pokémon destacado - VERSIÓN CORREGIDA
app.get('/api/featured', checkToken, async (req, res) => {
  let db;
  try {
    db = await mysql.createConnection(dbConfig);
    const [rows] = await db.execute('SELECT * FROM featured LIMIT 1');

    if (rows.length === 0) {
      return res.status(404).json({ error: 'No featured Pokémon found' });
    }

    const pokemon = rows[0];
    
    // Manejar correctamente los tipos
    if (typeof pokemon.types === 'string') {
      try {
        // Intentar parsear como JSON primero
        pokemon.types = JSON.parse(pokemon.types);
      } catch (jsonError) {
        // Si falla el JSON, asumir que es un string separado por comas
        pokemon.types = pokemon.types.split(',').map(t => t.trim());
      }
    }
    
    console.log('Retrieved Pokémon:', pokemon.name, 'Types:', pokemon.types);
    res.json(pokemon);
    
  } catch (error) {
    console.error('Error getting featured Pokémon:', error);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    if (db) await db.end();
  }
});

// Refrescar Pokémon destacado - VERSIÓN CORREGIDA
app.post('/api/featured/refresh', checkToken, async (req, res) => {
  let db;
  try {
    db = await mysql.createConnection(dbConfig);
    
    // 1. Obtener un Pokémon aleatorio de PokeAPI
    const randomId = Math.floor(Math.random() * 150) + 1;
    console.log(`Fetching Pokémon #${randomId} from PokeAPI...`);
    
    const response = await fetch(`https://pokeapi.co/api/v2/pokemon/${randomId}`);
    if (!response.ok) {
      throw new Error(`PokeAPI responded with status: ${response.status}`);
    }
    
    const data = await response.json();
    console.log(`Fetched Pokémon: ${data.name}`);
    
    // 2. Procesar los datos
    const image = data.sprites.other['official-artwork']?.front_default 
                || data.sprites.front_default;
    const types = data.types.map(t => t.type.name);
    
    console.log(`Types to save:`, types);
    
    // 3. Eliminar el Pokémon anterior
    await db.execute('DELETE FROM featured');
    
    // 4. Insertar el nuevo Pokémon - asegurarse de guardar como JSON
    const [rows] = await db.execute(
      `INSERT INTO featured (id, name, image, types) VALUES (?, ?, ?, ?)`, 
      [data.id, data.name, image, JSON.stringify(types)] // ← IMPORTANTE: JSON.stringify
    );
    
    console.log(`Saved featured: ${data.name} with types: ${types.join(', ')}`);
    
    res.json({ 
      message: 'Pokémon refreshed successfully',
      pokemon: { id: data.id, name: data.name, image, types }
    });
    
  } catch (error) {
    console.error('Error refreshing Pokémon:', error);
    res.status(500).json({ error: error.message });
  } finally {
    if (db) await db.end();
  }
});

// Función para arreglar los datos existentes en la base de datos
async function fixExistingData() {
  let db;
  try {
    db = await mysql.createConnection(dbConfig);
    
    // Verificar los datos actuales
    const [rows] = await db.execute('SELECT * FROM featured');
    
    if (rows.length > 0) {
      console.log('Fixing existing data...');
      
      for (const row of rows) {
        let typesArray;
        
        if (typeof row.types === 'string') {
          try {
            JSON.parse(row.types);
            // Si no da error, ya está en formato JSON
            console.log(`Data for ${row.name} is already correct`);
            continue;
          } catch (e) {
            // Convertir "grass,poison" a ["grass","poison"]
            typesArray = row.types.split(',').map(t => t.trim());
          }
        } else {
          typesArray = row.types;
        }
        
        // Actualizar con el formato correcto
        await db.execute(
          'UPDATE featured SET types = ? WHERE id = ?',
          [JSON.stringify(typesArray), row.id]
        );
        
        console.log(`Fixed types for ${row.name}:`, typesArray);
      }
    }
    
  } catch (error) {
    console.error('Error fixing data:', error);
  } finally {
    if (db) await db.end();
  }
}

// Inicializar con un Pokémon si la tabla está vacía
async function initializeFeaturedPokemon() {
  let db;
  try {
    db = await mysql.createConnection(dbConfig);
    
   
    const [rows] = await db.execute('SELECT COUNT(*) as count FROM featured');
    
    if (rows[0].count === 0) {
      console.log('Initializing with a default Pokémon...');
     
      const response = await fetch(`https://pokeapi.co/api/v2/pokemon/1`);
      const data = await response.json();
      
      const image = data.sprites.other['official-artwork']?.front_default 
                  || data.sprites.front_default;
      const types = data.types.map(t => t.type.name);
      
      await db.execute(
        `INSERT INTO featured (id, name, image, types) VALUES (?, ?, ?, ?)`, 
        [data.id, data.name, image, JSON.stringify(types)]
      );
      
      console.log(`Initialized with: ${data.name}`);
    } else {
      await fixExistingData();
    }
    
  } catch (error) {
    console.error('Error initializing featured Pokémon:', error);
  } finally {
    if (db) await db.end();
  }
}

app.listen(port, async () => {
  console.log(`Backend running http://localhost:${port}`);
  await initializeFeaturedPokemon();
});