import crypto from "crypto";
import net from "net";
import Client from "../models/Client.js";

const httpError = (statusCode, message) =>
    Object.assign(new Error(message), { statusCode });

const createApiKeyHash = (apiKey) =>
    crypto.createHash("sha256").update(apiKey).digest("hex");

const validateWebhookUrl = (value) => {
    if (typeof value !== "string" || !value.trim()) {
        throw httpError(400, "Webhook URL is required");
    }

    let url;
    try {
        url = new URL(value.trim());
    } catch {
        throw httpError(400, "Enter a valid webhook URL");
    }

    const hostname = url.hostname.toLowerCase();
    const ipAddress = hostname.startsWith("[") && hostname.endsWith("]")
        ? hostname.slice(1, -1)
        : hostname;

    // if (
    //     url.protocol !== "https:" ||
    //     url.username ||
    //     url.password ||
    //     hostname === "localhost" ||
    //     hostname.endsWith(".localhost") ||
    //     hostname.endsWith(".local") ||
    //     hostname.endsWith(".internal") ||
    //     net.isIP(ipAddress)
    // ) {
    //     throw httpError(400, "Webhook URL must use HTTPS and a public domain");
    // }

    return url.toString();
};

// Create a client and show its credentials only in this response.
export const createClient = async (req, res, next) => {
    try {
        const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
        if (!name || name.length > 100) {
            throw httpError(400, "Client name is required (maximum 100 characters)");
        }

        const webhookUrl = validateWebhookUrl(req.body.webhookUrl);
        const apiKey = `logistics_live_${crypto.randomBytes(32).toString("hex")}`;
        const webhookSecret = `whsec_${crypto.randomBytes(32).toString("hex")}`;

        const client = await Client.create({
            name,
            apiKeyHash: createApiKeyHash(apiKey),
            webhookUrl,
            webhookSecret,
            isActive: true,
        });

        return res.status(201).json({
            success: true,
            data: {
                id: client._id,
                name: client.name,
                webhookUrl: client.webhookUrl,
                isActive: client.isActive,
                apiKey,
                webhookSecret,
            },
            message: "Save these credentials now. They will not be shown again.",
        });
    } catch (error) {
        return next(error);
    }
};

export const listClients = async (req, res, next) => {
    try {
        const clients = await Client.find()
            .select("name webhookUrl isActive createdAt")
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({ success: true, data: clients });
    } catch (error) {
        return next(error);
    }
};

export const updateClientStatus = async (req, res, next) => {
    try {
        if (typeof req.body.isActive !== "boolean") {
            throw httpError(400, "isActive must be true or false");
        }

        const client = await Client.findByIdAndUpdate(
            req.params.id,
            { $set: { isActive: req.body.isActive } },
            { new: true, runValidators: true }
        ).select("name webhookUrl isActive");

        if (!client) throw httpError(404, "Client not found");

        return res.status(200).json({ success: true, data: client });
    } catch (error) {
        return next(error);
    }
};
