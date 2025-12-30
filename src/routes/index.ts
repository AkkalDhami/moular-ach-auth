import { Router } from "express";
import AuthRouter from "../modules/auth/auth.routes";
import UserRouter from "../modules/user/user.routes";
const router = Router();

router.use("/v1/auth", AuthRouter);
router.use("/v1/users", UserRouter);

export default router;
