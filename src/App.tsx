/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { AppProvider, useApp } from './lib/appContext.tsx';
import { RouterProvider, useRouter } from './lib/router.tsx';

// Front Office
import { FrontLayout } from './front/FrontLayout.tsx';
import { StoreHomePage } from './front/StoreHomePage.tsx';
import {
  AboutContactPage,
  PackDetailPage,
  ProductDetailPage,
  StoreCatalogPage,
  StoreCategoriesPage,
  StorePacksPage,
} from './front/StoreCatalogPages.tsx';
import {
  CartPage,
  CheckoutPage,
  CustomerAccountPage,
  CustomerForgotPasswordPage,
  CustomerLoginPage,
  CustomerRegisterPage,
} from './front/CustomerAuthAndAccount.tsx';

// Back Office
import { AdminAuthPage } from './admin/AdminAuthPage.tsx';
import { AdminLayout } from './admin/AdminLayout.tsx';
import { AdminDashboardPage } from './admin/AdminDashboardPage.tsx';
import { FutureProductsPage } from './admin/sourcing/FutureProductsPage.tsx';
import { FutureProductDetailPage } from './admin/sourcing/FutureProductDetailPage.tsx';
import { SupplierDetailPage, SuppliersPage } from './admin/sourcing/SuppliersPage.tsx';
import { OffersPage, PurchasesPage } from './admin/sourcing/OffersAndPurchasesPages.tsx';
import { ProductDetailPageAdmin, ProductsPage } from './admin/catalog/ProductsPage.tsx';
import { StockPage } from './admin/catalog/StockPage.tsx';
import { PacksPage } from './admin/catalog/PacksPage.tsx';
import { ClientDetailPage, ClientsPage } from './admin/prospection/ClientsPage.tsx';
import { InteractionsPage } from './admin/prospection/InteractionsPage.tsx';
import {
  FollowUpsPage,
  SalesPage,
  StoreOrdersAdminPage,
} from './admin/prospection/FollowUpsAndSalesPages.tsx';
import { CatalogConfigPage } from './admin/config/CatalogConfigPage.tsx';
import {
  CollaboratorsPage,
  PricingConfigPage,
} from './admin/config/PricingAndCollaboratorsPages.tsx';
import { ActivityLogPage, SettingsPage } from './admin/config/ActivityAndSettingsPages.tsx';

function AppRoutes() {
  const { path } = useRouter();
  const { staffUser, authChecked } = useApp();

  // Back Office routes (/admin...)
  if (path === '/admin' || path.startsWith('/admin/')) {
    if (!authChecked) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-sm text-slate-500">
          Chargement de votre session...
        </div>
      );
    }
    if (!staffUser || path === '/admin/login') {
      if (staffUser && path === '/admin/login') {
        return (
          <AdminLayout>
            <AdminDashboardPage />
          </AdminLayout>
        );
      }
      return <AdminAuthPage />;
    }

    let adminPage: React.ReactNode = <AdminDashboardPage />;

    if (path === '/admin' || path === '/admin/') {
      adminPage = <AdminDashboardPage />;
    } else if (path === '/admin/future-products') {
      adminPage = <FutureProductsPage />;
    } else if (path.startsWith('/admin/future-products/')) {
      const fpId = path.replace('/admin/future-products/', '').split('/')[0];
      adminPage = <FutureProductDetailPage fpId={fpId} />;
    } else if (path === '/admin/suppliers') {
      adminPage = <SuppliersPage />;
    } else if (path.startsWith('/admin/suppliers/')) {
      const supplierId = path.replace('/admin/suppliers/', '').split('/')[0];
      adminPage = <SupplierDetailPage supplierId={supplierId} />;
    } else if (path === '/admin/offers') {
      adminPage = <OffersPage />;
    } else if (path === '/admin/purchases') {
      adminPage = <PurchasesPage />;
    } else if (path === '/admin/products') {
      adminPage = <ProductsPage />;
    } else if (path.startsWith('/admin/products/')) {
      const productId = path.replace('/admin/products/', '').split('/')[0];
      adminPage = <ProductDetailPageAdmin productId={productId} />;
    } else if (path === '/admin/stock') {
      adminPage = <StockPage />;
    } else if (path === '/admin/packs') {
      adminPage = <PacksPage />;
    } else if (path === '/admin/clients') {
      adminPage = <ClientsPage />;
    } else if (path.startsWith('/admin/clients/')) {
      const clientId = path.replace('/admin/clients/', '').split('/')[0];
      adminPage = <ClientDetailPage clientId={clientId} />;
    } else if (path === '/admin/interactions') {
      adminPage = <InteractionsPage />;
    } else if (path === '/admin/follow-ups') {
      adminPage = <FollowUpsPage />;
    } else if (path === '/admin/sales') {
      adminPage = <SalesPage />;
    } else if (path === '/admin/orders') {
      adminPage = <StoreOrdersAdminPage />;
    } else if (path === '/admin/config') {
      adminPage = <CatalogConfigPage />;
    } else if (path === '/admin/pricing') {
      adminPage = <PricingConfigPage />;
    } else if (path === '/admin/collaborators') {
      adminPage = <CollaboratorsPage />;
    } else if (path === '/admin/activity') {
      adminPage = <ActivityLogPage />;
    } else if (path === '/admin/settings') {
      adminPage = <SettingsPage />;
    }

    return <AdminLayout>{adminPage}</AdminLayout>;
  }

  // Front Office routes
  let frontPage: React.ReactNode = <StoreHomePage />;

  if (path === '/' || path === '') {
    frontPage = <StoreHomePage />;
  } else if (path === '/produits') {
    frontPage = <StoreCatalogPage />;
  } else if (path === '/categories') {
    frontPage = <StoreCategoriesPage />;
  } else if (path.startsWith('/produit/')) {
    const productId = path.replace('/produit/', '').split('/')[0];
    frontPage = <ProductDetailPage productId={productId} />;
  } else if (path === '/packs') {
    frontPage = <StorePacksPage />;
  } else if (path.startsWith('/pack/')) {
    const packId = path.replace('/pack/', '').split('/')[0];
    frontPage = <PackDetailPage packId={packId} />;
  } else if (path === '/a-propos') {
    frontPage = <AboutContactPage mode="about" />;
  } else if (path === '/contact') {
    frontPage = <AboutContactPage mode="contact" />;
  } else if (path === '/connexion') {
    frontPage = <CustomerLoginPage />;
  } else if (path === '/inscription') {
    frontPage = <CustomerRegisterPage />;
  } else if (path === '/mot-de-passe-oublie') {
    frontPage = <CustomerForgotPasswordPage />;
  } else if (path === '/mon-compte') {
    frontPage = <CustomerAccountPage />;
  } else if (path === '/panier') {
    frontPage = <CartPage />;
  } else if (path === '/commander') {
    frontPage = <CheckoutPage />;
  }

  return <FrontLayout>{frontPage}</FrontLayout>;
}

export default function App() {
  return (
    <RouterProvider>
      <AppProvider>
        <AppRoutes />
      </AppProvider>
    </RouterProvider>
  );
}
