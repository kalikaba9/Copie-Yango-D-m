const { Router } = require('express');
const { requireRole, requireApprovedDriver } = require('../auth');
const { parsePoint, parseId } = require('../validation');
const rides = require('../services/rides');

const router = Router();

// Prix fixe avant de commander.
router.post('/estimate', async (req, res) => {
  const pickup = parsePoint(req.body.pickup, 'pickup');
  const dropoff = parsePoint(req.body.dropoff, 'dropoff');
  res.json(await rides.estimate(pickup, dropoff));
});

// Commander une course (passager).
router.post('/', requireRole('passenger'), async (req, res) => {
  const ride = await rides.createRide(req.user, {
    pickup: parsePoint(req.body.pickup, 'pickup'),
    dropoff: parsePoint(req.body.dropoff, 'dropoff'),
    paymentMethod: req.body.paymentMethod,
  });
  res.status(201).json({ ride });
});

// Course en cours de l'utilisateur (passager ou chauffeur), ou null.
router.get('/current', async (req, res) => {
  res.json({ ride: await rides.getCurrentRide(req.user) });
});

router.get('/:id', async (req, res) => {
  res.json({ ride: await rides.getRideForUser(parseId(req.params.id), req.user) });
});

// Actions du chauffeur.
router.post('/:id/accept', requireApprovedDriver, async (req, res) => {
  res.json({ ride: await rides.acceptRide(parseId(req.params.id), req.user) });
});
router.post('/:id/arrived', requireApprovedDriver, async (req, res) => {
  res.json({ ride: await rides.advanceRide(parseId(req.params.id), req.user, 'arrived') });
});
router.post('/:id/start', requireApprovedDriver, async (req, res) => {
  res.json({ ride: await rides.advanceRide(parseId(req.params.id), req.user, 'in_progress') });
});
router.post('/:id/complete', requireApprovedDriver, async (req, res) => {
  res.json({ ride: await rides.advanceRide(parseId(req.params.id), req.user, 'completed') });
});

// Passager ou chauffeur.
router.post('/:id/cancel', async (req, res) => {
  res.json({ ride: await rides.cancelRide(parseId(req.params.id), req.user) });
});
router.post('/:id/rate', async (req, res) => {
  res.json({ ride: await rides.rateRide(parseId(req.params.id), req.user, req.body.stars) });
});

module.exports = router;
