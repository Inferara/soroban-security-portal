import { FC, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import { RolesBreakdown } from './roles-breakdown';

const TextBlock = ({ children }: { children: React.ReactNode }) => {
  return (
    <Typography variant="body1" component="div" sx={{ pt: 2 }}>
      {children}
    </Typography>
  );
};

const H5 = ({ text }: { text: string }) => {
  return (
    <Typography variant="h5" component="h3" sx={{ pt: 2 }}>
      {text}
    </Typography>
  );
}

const ExternalLink = ({ url, text }: { url: string, text: string }) => {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {text}
    </a>
  );
};

const InternalLink = ({ path, text }: { path: string, text: string }) => {
  return (
    <a href={path}>
      {text}
    </a>
  );
};

// One column on small screens. From the lg breakpoint the sections sit in two
// columns, each at most 80 characters wide so lines stay easy to read, and the
// pair is centred, so a wide window has no large empty area on one side.
export const aboutLayoutSx = {
  p: 3,
  minHeight: '80vh',
  // Only from lg, where the width is 100%: below that the regular pages keep
  // content-box, so the padding is added to the 80% width, not taken out of it.
  boxSizing: { lg: 'border-box' },
  width: { xs: '80%', md: '80%', lg: '100%' },
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 80ch))' },
  justifyContent: 'center',
  alignItems: 'start',
  columnGap: 6,
  textAlign: 'justify',
} as const;

export const About: FC = () => {
  const { hash } = useLocation();

  // The router does not scroll to a #fragment on its own, e.g. /about#roles.
  useEffect(() => {
    const id = decodeURIComponent(hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
  }, [hash]);

  return (
    <Box component="div" data-testid="about-page" sx={aboutLayoutSx}>
      <Box sx={{ gridColumn: '1 / -1' }}>
        <Typography variant="h4" component="h2">
          Welcome to The Stellar Security Portal
        </Typography>
        <TextBlock>
          Your premier resource for everything related to securing projects on the <ExternalLink url="https://stellar.org/developers" text="Soroban smart contract platform"/>.
        </TextBlock>
      </Box>

      <Box data-testid="about-column">
        <H5 text="Mission" />
        <TextBlock>
          As Soroban&apos;s capabilities grow, so do the stakes. Deployed on Stellar&apos;s robust layer-1 blockchain, Soroban brings powerful smart contract functionality — but also attracts scrutiny in an inherently adversarial environment. The Stellar Security Portal is dedicated to supporting developers, auditors, and builders with clear, centralized guidance, tools, and insights to build securely from the ground up.
        </TextBlock>

        <H5 text="Stellar Public Good" />
        <TextBlock>
          The Stellar Security Portal is built as an open-source, community-minded resource aligned with Stellar&apos;s public-good mission. It provides transparent security findings, audit insights, and educational resources to benefit the wider Soroban ecosystem. Our initial milestones of the SCF project were completed in September of 2025, but we have continued to improve and maintain it since — now over 1,000 vulnerabilities logged in the portal.
        </TextBlock>
        <TextBlock>
          We participate in the <ExternalLink url="https://stellar.gitbook.io/scf-handbook/supporting-programs/public-goods-award/official-rules" text="SCF Public Goods Award" /> program, which supports ongoing maintenance, security, documentation, and incremental evolution of projects broadly beneficial to the Stellar ecosystem. Our most recent submissions include{' '}
          <ExternalLink url="https://github.com/SCF-Public-Goods-Maintenance/scf-public-goods-maintenance.github.io/pull/104" text="our latest public goods proposal (PR #104)" />{' '}
          and an{' '}
          <ExternalLink url="https://github.com/SCF-Public-Goods-Maintenance/scf-public-goods-maintenance.github.io/pull/59" text="earlier proposal (PR #59)" />
          , both of which outline the improvements and community value we&apos;ve delivered.
        </TextBlock>
        <TextBlock>
          For more information on what has changed and how you can get involved, read our{' '}
          <ExternalLink url="https://medium.com/@inferara/stellar-security-portal-update-whats-new-in-june-2026-f4b4f19fd953" text="June 2026 update on Medium" />{' '}
          or follow frequent updates in our{' '}
          <ExternalLink url="https://discord.com/channels/897514728459468821/1394263673278697483" text="Discord projects channel" />.
        </TextBlock>

        <H5 text="Recent Updates" />
        <TextBlock>
          The portal has grown significantly since launch. Here are some of the highlights from our latest round of improvements:
          <ul>
            <li><strong>Renamed to the Stellar Security Portal</strong> — reflecting a broader scope across the entire Stellar ecosystem, with a full visual refresh, animated homepage, and improved accessibility;</li>
            <li><strong>Community discussions</strong> — threaded comments with upvotes, @mentions, and real-time notifications on any vulnerability or protocol page;</li>
            <li><strong>Ratings and reviews</strong> — 1–5 star ratings for both protocols and auditors, weighted by reputation score;</li>
            <li><strong>Performance improvements</strong> — cover images are now cached and lazy-loaded; vulnerability descriptions load on demand;</li>
            <li><strong>Rich link previews</strong> — sharing a report or vulnerability link in Discord or on X now shows the actual title and description;</li>
            <li><strong>Lower contribution barrier</strong> — SCF Navigators and SCF Project members can now add and edit reports and vulnerabilities directly.</li>
          </ul>
          Visit the portal at <ExternalLink url="https://stellarsecurityportal.com" text="stellarsecurityportal.com" /> to try out the new features.
        </TextBlock>

        <H5 text="Stay Connected" />
        <TextBlock>
          <Stack direction="column" spacing={1} sx={{ pt: 1 }}>
            <Box>
              💬 <strong>Discord:</strong>{' '}
              <ExternalLink url="https://discord.com/channels/897514728459468821/1394263673278697483" text="Join the conversation in our projects channel" />
              {' '}— the best place for frequent updates and community discussion.
            </Box>
            <Box>
              📝 <strong>Medium:</strong>{' '}
              <ExternalLink url="https://medium.com/@inferara/stellar-security-portal-update-whats-new-in-june-2026-f4b4f19fd953" text="What's New in June 2026" />
              {' '}— a full breakdown of our latest features and improvements.
            </Box>
            <Box>
              🐙 <strong>GitHub:</strong>{' '}
              <ExternalLink url="https://github.com/Inferara/soroban-security-portal" text="Inferara/soroban-security-portal" />
              {' '}— open-source and open to contributions.
            </Box>
          </Stack>
        </TextBlock>

      </Box>

      <Box data-testid="about-column">
        <H5 text="What you can find in the Portal" />
        <TextBlock>
          <ul>
            <li><InternalLink path="/reports" text="Audit reports"/>, detailed <InternalLink path="/vulnerabilities" text="vulnerability descriptions"/>, and many more soon;</li>
            {/* , security tools (soon), checklists (soon), and expert insights (soon) — forming your "safety compass" within the Soroban ecosystem;</li> */}
            <li>Up to date database, aligned with the <ExternalLink url="https://stellar.org/blog/developers/the-soroban-audit-bank-fostering-a-secure-smart-contract-ecosystem" text="Soroban Security Audit Bank"/> from the <ExternalLink url="https://stellar.org/foundation" text="Stellar Development Foundation"/>, the Portal connects you with structured audit insights, streamlined processes, and educational opportunities (soon). Whether you&apos;re launching a new DeFi protocol or enhancing an existing dApp, you&apos;ll find development and security guidance;</li>
            {/* <li>Soroban emphasizes testability, offering local testing, unit and integration tests, fuzzing, and static analysis via Rust tooling. We highlight (soon) STRIDE-based threat modeling, formal verification options, and tooling from trusted providers—helping teams catch vulnerabilities early and efficiently;</li>
            <li>From developer workshops to fireside chats featuring industry experts, we bring you the latest thinking on proactive security and evolving threats. You'll also find recommendations, checklists, and real-world audit analysis;</li>
            <li>To prevent scattered information from slowing you down, our community-powered knowledge base (soon) aggregates vulnerabilities, past audits, and best practices into a searchable, well-classified repository—complete with moderation and advanced integration capabilities.</li> */}
          </ul>
        </TextBlock>

        <H5 text="Why the Portal exists" />
        <TextBlock>
          <ul>
            <li><strong>Security is foundational:</strong> Soroban, built in Rust, offers strong safety features — but ecosystem-wide safety depends on builders being informed and proactive;</li>
            <li><strong>A proactive approach wins:</strong> Stellar&apos;s Audit Bank embeds security before launch — helping prevent hacks and build user trust. The Portal amplifies this mission with full visibility and education.</li>
            <li><strong>Learning from real mistakes:</strong> By spotlighting actual audits, common pitfalls, and expert insights, we help you avoid repeating others&apos; errors — and encourage resilient, secure code.</li>
          </ul>
        </TextBlock>

        <H5 text="For whom" />
        <TextBlock>
          <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
            <Box component="thead">
              <Box component="tr" sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
                <Box component="th" sx={{ textAlign: 'left', p: 1 }}>Role</Box>
                <Box component="th" sx={{ textAlign: 'left', p: 1 }}>Why It Matters</Box>
              </Box>
            </Box>
            <Box component="tbody">
              <Box component="tr" sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
                <Box component="td" sx={{ p: 1 }}>Developers & Builders</Box>
                <Box component="td" sx={{ p: 1 }}>Prepare for audits, understand toolchains, and implement best practices before going live.</Box>
              </Box>
              <Box component="tr" sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
                <Box component="td" sx={{ p: 1 }}>Security Auditors & Researchers</Box>
                <Box component="td" sx={{ p: 1 }}>Access aggregated findings, audit reports, and share emerging vulnerabilities.</Box>
              </Box>
              <Box component="tr" sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
                <Box component="td" sx={{ p: 1 }}>Teams Seeking Audits</Box>
                <Box component="td" sx={{ p: 1 }}>View what auditors reports look like and reach out to one you like and trust most.</Box>
              </Box>
              <Box component="tr">
                <Box component="td" sx={{ p: 1 }}>Curious Community Members</Box>
                <Box component="td" sx={{ p: 1 }}>Stay informed on ecosystem-wide security standards, tooling, and learning opportunities.</Box>
              </Box>
            </Box>
          </Box>
        </TextBlock>

        <RolesBreakdown />

        <H5 text="Get Involved"/>
        <TextBlock>
          The portal is only as good as the community behind it. Here&apos;s how you can help:
          <ul>
            <li>Leave a star review on a protocol or auditor you&apos;ve worked with — your experience helps others make informed decisions;</li>
            <li>Know of a missing audit report? If you hold the <strong>Navigator role</strong> in the <ExternalLink url="https://discord.gg/stellardev" text="official Stellar Discord" />, you can submit it directly — see our <ExternalLink url="https://medium.com/@inferara/how-the-soroban-security-portal-is-evolving-5a37cb674217" text="Medium article" /> for details. Otherwise, let us know in our <ExternalLink url="https://discord.com/channels/897514728459468821/1394263673278697483" text="Discord projects channel" />;</li>
            <li>Are you an audited protocol? Share your experience or comment on your report to update the community on what changed post-audit;</li>
            <li>Want to contribute code or data? Check out the{' '}<ExternalLink url="https://github.com/Inferara/soroban-security-portal" text="open-source repository on GitHub" />.</li>
          </ul>
        </TextBlock>

        <H5 text="Our Gratitude"/>
        <Box component="img"
          sx={{ width: { xs: '80%', md: '50%' }, display: 'flex', justifyContent: 'left', my: 3 }}
          src="/static/images/sfc-lockup-svg-white.svg"
          alt="Stellar Community Fund"
        />
        <TextBlock>
          The development of the <ExternalLink url="https://communityfund.stellar.org/dashboard/projects/recy31Stl9XP0x7EA" text="Stellar Security Portal" /> was proudly supported by the{' '}
          <ExternalLink url="https://communityfund.stellar.org/" text="Stellar Community Fund" />.
        </TextBlock>
        <TextBlock>We are deeply grateful to the Stellar community for recognizing the importance of security in the Soroban ecosystem and for providing the resources to turn this vision into reality. This sponsorship not only helped us launch the portal but also reinforced the shared belief that secure smart contracts are the foundation of trust and adoption on Stellar.</TextBlock>
        <TextBlock>This support empowers us to continue building tools, knowledge bases, and educational resources that help developers, auditors, and the community at large create safer decentralized applications. Together with Stellar, we&apos;re shaping a secure and sustainable future for Soroban.</TextBlock>
      </Box>
    </Box>
  );
};
