import { Box, Button, Link, Paper, Typography, alpha } from "@mui/material";
import { FC } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { HomepageSubtitle } from "./homepage-subtitle";
import { useAppAuth } from "../../../authentication/useAppAuth";
import { ROLES_SECTION_ID } from "../about/roles-breakdown";

export interface RolesInfoProps {
  isCompact: boolean;
}

export const RolesInfo: FC<RolesInfoProps> = ({ isCompact = false }) => {
  const navigate = useNavigate();
  const { isAuthenticated, userName, isAdmin, isModerator, isContributor } = useAppAuth();

  const getUserPermissions = () => {
    if (isAdmin || isModerator) {
      return ["read", "download", "create", "approve"];
    } else if (isContributor) {
      return ["read", "download", "create"];
    } else {
      return ["read", "download"];
    }
  };

  const getUserRoleName = () => {
    if (isAdmin) return "Admin";
    if (isModerator) return "Moderator";
    if (isContributor) return "Contributor";
    return "User (logged in)";
  };

  return (
    <Paper
      elevation={3}
      sx={{
        p: isCompact ? 2 : 3,
        borderRadius: 2,
        backgroundColor: "transparent",
        backdropFilter: "blur(10px)",
        backgroundImage: "none",
        boxShadow: "none",
        overflow: "hidden",
        width: "100%",
        boxSizing: "border-box",
        maxWidth: 1200,
        mx: "auto",
      }}
    >
      <HomepageSubtitle title={isAuthenticated ? `Welcome, ${userName}` : "How to contribute"} isCompact={isCompact} uppercaseTitle={!isAuthenticated} />
      <Box
        sx={{
          width: "100%",
          boxSizing: "border-box",
          px: { xs: 2, md: 5 },
          py: { xs: 3, md: 5 },
          display: "flex",
          flexDirection: "column",
          gap: 5,
        }}
      >
        {isAuthenticated ? (
          // The role box, the line under it and the button share one centred column.
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 3,
              width: "100%",
              maxWidth: 600,
              mx: "auto",
              textAlign: "center",
            }}
          >
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 2,
                p: 3,
                borderRadius: 2,
                // Tinted from the text colour so the box shows in the light theme too.
                backgroundColor: (theme) => alpha(theme.palette.text.primary, 0.05),
                width: "100%",
                boxSizing: "border-box",
              }}
            >
              <Typography variant="h6" color="primary">
                Your Role: {getUserRoleName()}
              </Typography>
              <Typography variant="body1">
                Your Permissions: {getUserPermissions().join(", ")}
              </Typography>
              <Typography variant="body1">
                See the{" "}
                <Link component={RouterLink} to={`/about#${ROLES_SECTION_ID}`} underline="hover">
                  roles breakdown on the About page
                </Link>
                .
              </Typography>
              {(isAdmin || isModerator || isContributor) && (
                <Typography variant="body2" sx={{ mt: 1 }}>
                  Thank you for contributing to the Stellar Security Portal!
                </Typography>
              )}
            </Box>
            <Box>
              <Typography variant="body1" sx={{ mb: 2 }}>
                Your contributions help improve the Portal and secure the Soroban ecosystem.
              </Typography>
              <Typography variant="body1">
                Continue engaging in{" "}
                <a href="https://discord.gg/vFHctE64fv" target="_blank" rel="noopener noreferrer">
                  Stellar Developers Discord Server
                </a>{" "}
                to maintain your role.
              </Typography>
            </Box>
            <Button variant="outlined" size="large" onClick={() => navigate("/profile")} sx={{ px: 3, py: 1 }}>
              My Profile
            </Button>
          </Box>
        ) : (
          // Non-authenticated User View
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) minmax(220px, 1fr)" },
              alignItems: "center",
              gap: { xs: 3, md: 5 },
            }}
          >
            <Box
              sx={{
                width: "100%",
                maxWidth: 640,
                justifySelf: { xs: "center", md: "end" },
                textAlign: { xs: "center", md: "right" },
              }}
            >
              <Typography variant="body1" sx={{ mb: 2 }}>
                Your contributions help improve the Portal and secure the Soroban ecosystem.
              </Typography>
              <Typography variant="body1">
                Claim your role by authorizing with your Discord account in{" "}
                <a href="https://discord.gg/UAnpE7pa" target="_blank" rel="noopener noreferrer">
                  Stellar Developers Discord Server
                </a>
              </Typography>
            </Box>
            <Box
              sx={{
                display: "flex",
                width: "100%",
                justifyContent: { xs: "center", sm: "center", md: "flex-start" },
              }}
            >
              <Button variant="contained" size="large" onClick={() => navigate("/login")} sx={{ px: 3, py: 1 }}>
                Log In
              </Button>
            </Box>
          </Box>
        )}
        <Box
          sx={{
            display: "grid",
            gridTemplateAreas: { xs: '"copy" "visual"', md: '"visual copy"' },
            gridTemplateColumns: { xs: "1fr", md: "minmax(220px, 1fr) minmax(0, 1fr)" },
            alignItems: "center",
            gap: { xs: 3, md: 5 },
          }}
        >
          <Box
            sx={{
              gridArea: "copy",
              width: "100%",
              maxWidth: 640,
              justifySelf: { xs: "center", md: "start" },
              textAlign: { xs: "center", md: "left" },
            }}
          >
            {/* Shown before sign-in too, so visitors can see what each role can do before claiming one. */}
            <Typography variant="body1" sx={{ mb: 2 }}>
              Roles are automatically granted according to the Stellar community guidelines. See{" "}
              <Link component={RouterLink} to={`/about#${ROLES_SECTION_ID}`} underline="hover">
                what each role can do
              </Link>
              .
            </Typography>
            <Typography variant="body1">
              Defined in the{" "}
              <a
                target="_blank"
                rel="noopener noreferrer"
                href="https://stellarcommunityfund.gitbook.io/scf-handbook/governance/verified-members/how-to-become-verified"
              >
                Stellar Community Fund Handbook
              </a>
            </Typography>
          </Box>
          <Box
            sx={{
              gridArea: "visual",
              display: "flex",
              width: "100%",
              justifyContent: { xs: "center", sm: "center", md: "flex-end" },
            }}
          >
            <Box
              component="img"
              src="/static/images/handbook-logo.avif"
              alt="Stellar Community Fund Handbook"
              sx={{ width: { xs: "min(220px, 60%)", sm: 220, md: 120 }, height: "auto" }}
            />
          </Box>
        </Box>
      </Box>
    </Paper>
  );
};
