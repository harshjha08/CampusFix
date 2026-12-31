export function authorizeRole(...allowedRoles) {
    return (req, res, next) => {
        if (!allowedRoles.includes(req.user.role)) {
            res.status(403).json({
                message: "You do not have permission to access this resource",
            });
            return;
        }

        next();
    };
}