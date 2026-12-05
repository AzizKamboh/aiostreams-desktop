import { Outlet, useLocation } from '@tanstack/react-router';
import { useDisclosure } from '@aiostreams/ui/hooks/disclosure';
import { useMediaQuery } from '@aiostreams/ui/hooks/media-query';
import {
  ConfirmationDialog,
  useConfirmationDialog,
} from '@aiostreams/ui/shared/confirmation-dialog';
import { DonationModal } from '@aiostreams/ui/shared/donation-modal';
import { useSession } from '@/context/session';
<<<<<<< HEAD
import { BiLogOutCircle, BiSliderAlt } from 'react-icons/bi';
// AIOStreams Integrated: a "Home" entry inside the desktop app only.
import { desktopFooterItems } from '@/lib/desktop-embed';
import { LayoutHeaderBackground } from '@/components/layout-header-background';
import { NAV, SECTIONED } from '@/app/dashboard/nav';
=======
import { dashboardPageAt } from '@/app/dashboard/nav';
import {
  DashboardBrand,
  DashboardFooter,
  DashboardNav,
  DashboardShell,
  PAGE_LIST,
  useParentNav,
} from '@/app/dashboard/shell';
import { PHONE_LAYOUT, WIDE_LAYOUT } from '@/components/shell/breakpoints';
import { NavIconButton } from '@/components/shell/header';
import { ShellSidebar } from '@/components/shell/sidebar';
>>>>>>> 58359e86fd8ed006bc017c82391b70681a8aac18
import {
  DashboardCommandPaletteProvider,
  useDashboardCommandPalette,
} from '@/context/dashboard-command-palette';
import { DashboardCommandPalette } from '@/components/shared/command-palette';

export function DashboardLayout() {
  return (
    <DashboardCommandPaletteProvider>
      <DashboardFrame />
      <DashboardCommandPalette />
    </DashboardCommandPaletteProvider>
  );
}

function DashboardFrame() {
  // session is guaranteed by the route's beforeLoad — no loading gate needed
  const { signOut } = useSession();
  const { open: openSearch } = useDashboardCommandPalette();
  const { pathname } = useLocation();
  const page = dashboardPageAt(pathname);
  const wide = useMediaQuery(WIDE_LAYOUT);
  const phone = useMediaQuery(PHONE_LAYOUT);
  const drawer = useDisclosure(false);
  const donation = useDisclosure(false);
  const { down, up } = useParentNav();

  const confirmSignOut = useConfirmationDialog({
    title: 'Sign Out',
    description: 'Are you sure you want to sign out?',
    onConfirm: async () => {
      await signOut();
      window.location.href = '/login';
    },
  });
  const openSignOut = confirmSignOut.open;

<<<<<<< HEAD
  const items: SidebarItem[] = NAV.map((n) => {
    const sections = SECTIONED[n.href];
    if (sections) {
      const isOn = pathname.startsWith(n.href);
      return {
        name: n.label,
        iconType: n.icon,
        isCurrent: isOn,
        expanded: isOn,
        onClick: () => navigate({ to: n.href }),
        subItems: sections.map((s) => ({
          name: s.label,
          iconType: s.icon,
          isCurrent: pathname === `${n.href}/${s.id}`,
          onClick: () => navigate({ to: `${n.href}/${s.id}` }),
        })),
      };
    }
    return {
      name: n.label,
      iconType: n.icon,
      isCurrent: pathname === n.href || pathname === `${n.href}/`,
      onClick: () => navigate({ to: n.href }),
    };
  });

  const footerItems: SidebarItem[] = [
    ...desktopFooterItems(),
    {
      name: 'Configure',
      iconType: BiSliderAlt,
      onClick: () => navigate({ to: '/stremio/configure' }),
    },
    {
      name: 'Sign Out',
      iconType: BiLogOutCircle,
      onClick: () => confirmSignOut.open(),
    },
  ];

=======
  const leading = wide ? null : !phone || page === 'overview' ? (
    <NavIconButton
      icon="menu"
      label="All pages"
      onClick={phone ? () => down(PAGE_LIST) : drawer.open}
    />
  ) : (
    <NavIconButton icon="back" label="Back" onClick={() => up(PAGE_LIST)} />
  );
>>>>>>> 58359e86fd8ed006bc017c82391b70681a8aac18
  return (
    <DashboardShell.Provider
      value={{ leading, signOut: openSignOut, donate: donation.open }}
    >
      <div className="flex min-h-screen">
        {!phone && (
          <ShellSidebar
            drawer={
              wide
                ? undefined
                : {
                    open: drawer.isOpen,
                    onOpenChange: (open) =>
                      open ? drawer.open() : drawer.close(),
                  }
            }
            brand={<DashboardBrand />}
            search={{ label: 'Search dashboard', onOpen: openSearch }}
            footer={<DashboardFooter />}
          >
            <DashboardNav variant="sidebar" />
          </ShellSidebar>
        )}
        <main className="flex min-w-0 flex-1 flex-col">
          <Outlet />
        </main>
      </div>
      <ConfirmationDialog {...confirmSignOut} />
      <DonationModal open={donation.isOpen} onOpenChange={donation.toggle} />
    </DashboardShell.Provider>
  );
}
