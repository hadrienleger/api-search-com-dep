/****************************************************
 * Fichier : api-search_communes.js
 ****************************************************/
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');

// Charger .env si NODE_ENV n'est pas production
if (process.env.NODE_ENV !== 'production') {
  require('dotenv').config();
}

// Connexion PG
const pool = new Pool({
  connectionString: process.env.ZENMAP_DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production'
    ? { rejectUnauthorized: false }
    : false
});

const app = express();
app.use(cors());
app.use(express.json());

// Endpoint de recherche de communes / départements
app.get('/search_communes', async (req, res) => {
  try {
    const queryString = req.query.q;
    if (!queryString || queryString.length < 3) {
      return res.status(400).json({ error: 'Veuillez saisir au moins 3 caractères.' });
    }
    
    // On exécute deux requêtes : une pour les communes et une pour les départements
    console.time('Search: communes');
    const communesQuery = `
      SELECT DISTINCT ON (insee_com)
        insee_com as code,
        nom || ' (' || insee_dep || ')' as display,
        'commune' as type
      FROM decoupages.communes
      WHERE nom ILIKE '%' || $1 || '%'
      ORDER BY insee_com, insee_arm NULLS FIRST
      LIMIT 4
    `;
    const communesResult = await pool.query(communesQuery, [queryString]);
    console.timeEnd('Search: communes');
    
    console.time('Search: departments');
    const departmentsQuery = `
      SELECT DISTINCT insee_dep as code,
             nom_dep || ' (' || insee_dep || ')' as display,
             'department' as type
      FROM decoupages.communes
      WHERE nom_dep ILIKE '%' || $1 || '%'
      LIMIT 4
    `;
    const depsResult = await pool.query(departmentsQuery, [queryString]);
    console.timeEnd('Search: departments');
    
    // On fusionne les résultats
    let suggestions = [];
    // Ici, tu peux décider de l'ordre de priorité.
    // Par exemple, on met en premier les communes, puis les départements.
    suggestions.push(...communesResult.rows);
    suggestions.push(...depsResult.rows);
    
    // On limite le résultat global à 4 suggestions
    suggestions = suggestions.slice(0, 4);
    
    return res.json({ suggestions });
  } catch (err) {
    console.error('Erreur dans /search_communes:', err);
    return res.status(500).json({ error: err.message });
  }
});

// Petit test endpoint
app.get('/ping', (req, res) => {
  res.json({ message: 'pong', date: new Date() });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`API de recherche démarrée sur le port ${PORT}`);
});
