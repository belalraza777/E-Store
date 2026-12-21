import { getDashboardLogic } from "../../services/adminDashboardService.js";

const getDashboard = async (req, res) => {
    const data = await getDashboardLogic(req.query.period);
    return res.status(200).json({ success: true, data });
};

export default { getDashboard };
