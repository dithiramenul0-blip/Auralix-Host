import { Router, type IRouter } from "express";
import healthRouter from "./health";
import statsRouter from "./stats";
import guildsRouter from "./guilds";
import usersRouter from "./users";
import vpsRouter from "./vps";
import serversRouter from "./servers";
import nodesRouter from "./nodes";
import ticketsRouter from "./tickets";
import billingRouter from "./billing";
import backupsRouter from "./backups";
import networksRouter from "./networks";
import monitoringRouter from "./monitoring";
import miscRouter from "./misc";

const router: IRouter = Router();

router.use(healthRouter);
router.use(statsRouter);
router.use(guildsRouter);
router.use(usersRouter);
router.use(vpsRouter);
router.use(serversRouter);
router.use(nodesRouter);
router.use(ticketsRouter);
router.use(billingRouter);
router.use(backupsRouter);
router.use(networksRouter);
router.use(monitoringRouter);
router.use(miscRouter);

export default router;
