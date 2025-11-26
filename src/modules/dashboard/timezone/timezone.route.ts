import express from "express";
import { verifyUserToken } from "@/middleware/authmiddleware";
import { TimezoneController } from "./timezone.controller";
// import { getAllTimezonesQuerySchema } from "./timezone.validator";
// import { validateRequest } from "@/middleware/validateRequest";

const router = express.Router();

const timezoneController = new TimezoneController();


router.get(
    '/',
    verifyUserToken,
    // validateRequest({
    //     query: getAllTimezonesQuerySchema,
    // }),
    timezoneController.getAllTimezones,
);

export default router;