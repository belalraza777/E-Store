import { lazy, Suspense } from "react";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import DashboardLayout from "./components/DashboardLayout";
import RequireAuth from "./components/RequireAuth";
import Login from "./pages/auth/Login";

// Every page is loaded only when it is opened, so a boy's phone
// never downloads the admin screens.
const LogisticsDashboard = lazy(() => import("./pages/logistics/admin/Dashboard"));
const Shipments = lazy(() => import("./pages/logistics/admin/Shipments"));
const Clients = lazy(() => import("./pages/logistics/admin/Clients"));

const PickupAdminDashboard = lazy(() => import("./pages/pickup/admin/Dashboard"));
const PickupBoys = lazy(() => import("./pages/pickup/admin/PickupBoys"));
const PickupBoyDashboard = lazy(() => import("./pages/pickup/boy/Dashboard"));
const Pickups = lazy(() => import("./pages/pickup/boy/Pickups"));

const DeliveryAdminDashboard = lazy(() => import("./pages/delivery/admin/Dashboard"));
const DeliveryBoys = lazy(() => import("./pages/delivery/admin/DeliveryBoys"));
const Parcels = lazy(() => import("./pages/delivery/admin/Parcels"));
const DeliveryBoyDashboard = lazy(() => import("./pages/delivery/boy/Dashboard"));
const Deliveries = lazy(() => import("./pages/delivery/boy/Deliveries"));

// The frame for one area, only for people who are logged in to that area
function Protected({ area }) {
    return (
        <RequireAuth area={area}>
            <DashboardLayout area={area} />
        </RequireAuth>
    );
}

function NotFound() {
    return (
        <div className="auth">
            <h1>Page not found</h1>
            <Link to="/login">Go to login</Link>
        </div>
    );
}

export default function App() {
    return (
        <Suspense fallback={<p className="empty">Loading...</p>}>
            <Routes>
                <Route path="/" element={<Navigate to="/login" replace />} />
                <Route path="/login" element={<Login />} />
                <Route path="/login/:area" element={<Login />} />

                <Route path="/logistics" element={<Protected area="logistics" />}>
                    <Route index element={<LogisticsDashboard />} />
                    <Route path="shipments" element={<Shipments />} />
                    <Route path="clients" element={<Clients />} />
                </Route>

                <Route path="/pickup/admin" element={<Protected area="pickup-admin" />}>
                    <Route index element={<PickupAdminDashboard />} />
                    <Route path="boys" element={<PickupBoys />} />
                </Route>
                <Route path="/pickup/boy" element={<Protected area="pickup-boy" />}>
                    <Route index element={<PickupBoyDashboard />} />
                    <Route path="pickups" element={<Pickups />} />
                </Route>

                <Route path="/delivery/admin" element={<Protected area="delivery-admin" />}>
                    <Route index element={<DeliveryAdminDashboard />} />
                    <Route path="boys" element={<DeliveryBoys />} />
                    <Route path="parcels" element={<Parcels />} />
                </Route>
                <Route path="/delivery/boy" element={<Protected area="delivery-boy" />}>
                    <Route index element={<DeliveryBoyDashboard />} />
                    <Route path="deliveries" element={<Deliveries />} />
                </Route>

                <Route path="*" element={<NotFound />} />
            </Routes>
        </Suspense>
    );
}
