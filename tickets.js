/**
 * Ticket API. All ticket data from Postgres; no localStorage.
 * Status workflow: intake -> diagnostic -> repair -> ready_for_pickup -> completed
 */
const express = require('express');
const router = express.Router();
const pool = require('../db/connection');

const VALID_STATUSES = ['intake', 'diagnostic', 'repair', 'ready_for_pickup', 'completed'];
const REQUIRED_FIELDS = ['po_number', 'company_name', 'contact_name', 'equipment_name', 'estimate_required', 'issues'];

function hasAllRequiredFields(body) {
  return REQUIRED_FIELDS.every((key) => body[key] !== undefined && body[key] !== null && body[key] !== '');
}

/**
 * GET /api/tickets
 * All tickets, newest first.
 */
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, po_number, company_name, contact_name, equipment_name, estimate_required, issues, status, created_at
       FROM tickets
       ORDER BY created_at DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('GET /api/tickets error:', err);
    res.status(500).json({ error: 'Failed to fetch tickets' });
  }
});

/**
 * GET /api/tickets/:id
 * Single ticket by id.
 */
router.get('/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const result = await pool.query(
      `SELECT id, po_number, company_name, contact_name, equipment_name, estimate_required, issues, status, created_at
       FROM tickets WHERE id = $1`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('GET /api/tickets/:id error:', err);
    res.status(500).json({ error: 'Failed to fetch ticket' });
  }
});

/**
 * POST /api/tickets
 * Create ticket. All required fields must be provided; status/created_at are set by DB.
 */
router.post('/', async (req, res) => {
  try {
    const body = req.body || {};
    if (!hasAllRequiredFields(body)) {
      return res.status(400).json({
        error: 'Missing required fields',
        required: REQUIRED_FIELDS,
      });
    }

    const estimateRequired = Boolean(body.estimate_required);
    const result = await pool.query(
      `INSERT INTO tickets (po_number, company_name, contact_name, equipment_name, estimate_required, issues)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, po_number, company_name, contact_name, equipment_name, estimate_required, issues, status, created_at`,
      [
        String(body.po_number).trim(),
        String(body.company_name).trim(),
        String(body.contact_name).trim(),
        String(body.equipment_name).trim(),
        estimateRequired,
        String(body.issues).trim(),
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('POST /api/tickets error:', err);
    res.status(500).json({ error: 'Failed to create ticket' });
  }
});

/**
 * PATCH /api/tickets/:id
 * Update ticket fields (any of po_number, company_name, contact_name, equipment_name, estimate_required, issues).
 */
router.patch('/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const body = req.body || {};
    const allowed = ['po_number', 'company_name', 'contact_name', 'equipment_name', 'estimate_required', 'issues'];
    const updates = [];
    const values = [];
    let paramIndex = 1;

    for (const key of allowed) {
      if (body[key] !== undefined) {
        updates.push(`${key} = $${paramIndex}`);
        values.push(key === 'estimate_required' ? Boolean(body[key]) : String(body[key]).trim());
        paramIndex++;
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    values.push(id);
    const result = await pool.query(
      `UPDATE tickets SET ${updates.join(', ')} WHERE id = $${paramIndex}
       RETURNING id, po_number, company_name, contact_name, equipment_name, estimate_required, issues, status, created_at`,
      values
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('PATCH /api/tickets/:id error:', err);
    res.status(500).json({ error: 'Failed to update ticket' });
  }
});

/**
 * PATCH /api/tickets/:id/status
 * Update only status. Body: { status }.
 */
router.patch('/:id/status', async (req, res) => {
  try {
    const id = req.params.id;
    const status = req.body?.status;
    if (!status || !VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        error: 'Invalid or missing status',
        valid: VALID_STATUSES,
      });
    }

    const result = await pool.query(
      `UPDATE tickets SET status = $1 WHERE id = $2
       RETURNING id, po_number, company_name, contact_name, equipment_name, estimate_required, issues, status, created_at`,
      [status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('PATCH /api/tickets/:id/status error:', err);
    res.status(500).json({ error: 'Failed to update status' });
  }
});

module.exports = router;
