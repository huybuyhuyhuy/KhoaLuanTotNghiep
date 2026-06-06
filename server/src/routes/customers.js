import { Router } from 'express';
import { adminMiddleware, authMiddleware } from '../middlewares/authMiddleware.js';
import {
  createCustomerAddressHandler,
  createCustomerHandler,
  createCustomerRankHandler,
  customerStatistics,
  deleteCustomerAddressHandler,
  deleteCustomerHandler,
  deleteCustomerRankHandler,
  getCustomerDetail,
  listCustomerAddressesHandler,
  listCustomerRanks,
  listCustomers,
  lockCustomerHandler,
  setDefaultCustomerAddressHandler,
  updateCustomerAddressHandler,
  updateCustomerHandler,
  updateCustomerRankHandler,
  unlockCustomerHandler,
} from '../controllers/customerController.js';

const router = Router();

router.use(authMiddleware);

router.get('/addresses', listCustomerAddressesHandler);
router.post('/addresses', createCustomerAddressHandler);
router.put('/addresses/:id', updateCustomerAddressHandler);
router.delete('/addresses/:id', deleteCustomerAddressHandler);
router.patch('/addresses/:id/default', setDefaultCustomerAddressHandler);

router.use(adminMiddleware);
router.get('/statistics', customerStatistics);
router.get('/ranks', listCustomerRanks);
router.post('/ranks', createCustomerRankHandler);
router.put('/ranks/:id', updateCustomerRankHandler);
router.delete('/ranks/:id', deleteCustomerRankHandler);
router.get('/', listCustomers);
router.get('/:id', getCustomerDetail);
router.post('/', createCustomerHandler);
router.put('/:id', updateCustomerHandler);
router.delete('/:id', deleteCustomerHandler);
router.post('/:id/lock', lockCustomerHandler);
router.post('/:id/unlock', unlockCustomerHandler);

export default router;
