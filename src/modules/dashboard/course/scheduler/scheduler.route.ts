import { Router } from 'express';

import { SchedulerController } from './scheduler.controller';

import { verifyUserToken } from '@/middleware/authmiddleware';

const schedulerController = new SchedulerController();

const router = Router();

router.post('/', verifyUserToken, schedulerController.createSchedule);
router.get('/', verifyUserToken, schedulerController.getAllSchedules);
router.get('/block/:block_id/details', verifyUserToken, schedulerController.getBlockScheduleDetails);
router.post('/delete', verifyUserToken, schedulerController.deleteSchedules);
router.post('/move', verifyUserToken, schedulerController.moveSchedule);
router.post('/update', verifyUserToken, schedulerController.updateSchedule);
router.get('/business-units/event', verifyUserToken, schedulerController.getEventBusinessUnits);
router.get('/business-units', verifyUserToken, schedulerController.getAllBusinessUnits);
router.get('/courses/:business_unit_id', verifyUserToken, schedulerController.getAllCourses);
router.get('/instructors/:business_unit_id', verifyUserToken, schedulerController.getAllInstructors);
router.get('/time-slots/:business_unit_id', verifyUserToken, schedulerController.getTimeSlots);

export default router;

