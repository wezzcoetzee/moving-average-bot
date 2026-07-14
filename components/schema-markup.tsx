export function SchemaMarkup() {
  const siteUrl =
    process.env.NEXT_PUBLIC_APP_URL || "https://ma-bot.example.com";

  const softwareApplicationSchema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "MA Trading Bot",
    applicationCategory: "FinanceApplication",
    applicationSubCategory: "Cryptocurrency Trading",
    operatingSystem: "Web",
    description:
      "Automated moving average trading bot for Hyperliquid perpetuals. Execute algorithmic trading strategies with configurable leverage, margin allocation, and daily automated execution.",
    url: siteUrl,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
    },
    featureList: [
      "Automated moving average trading",
      "Hyperliquid perpetuals integration",
      "Configurable leverage settings",
      "Multi-currency support",
      "Daily automated execution",
      "Position tracking and P/L reporting",
      "Wallet balance monitoring",
    ],
    screenshot: `${siteUrl}/opengraph-image`,
  };

  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "MA Trading Bot",
    url: siteUrl,
    logo: {
      "@type": "ImageObject",
      url: `${siteUrl}/icon.svg`,
      width: 512,
      height: 512,
    },
    description:
      "Automated cryptocurrency trading solutions for Hyperliquid perpetuals",
    sameAs: [],
  };

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "MA Trading Bot",
    url: siteUrl,
    description:
      "Automated moving average trading bot for Hyperliquid perpetuals",
    inLanguage: "en-US",
    publisher: {
      "@type": "Organization",
      name: "MA Trading Bot",
      url: siteUrl,
    },
  };

  const webPageSchema = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "MA Trading Bot - Automated Hyperliquid Trading",
    description:
      "Automated moving average trading bot for Hyperliquid perpetuals. Execute algorithmic trading strategies with configurable leverage, margin allocation, and daily automated execution.",
    url: siteUrl,
    isPartOf: {
      "@type": "WebSite",
      name: "MA Trading Bot",
      url: siteUrl,
    },
    about: {
      "@type": "Thing",
      name: "Cryptocurrency Trading Automation",
    },
    mainEntity: {
      "@type": "SoftwareApplication",
      name: "MA Trading Bot",
    },
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: siteUrl,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(softwareApplicationSchema),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(organizationSchema),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteSchema),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(webPageSchema),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbSchema),
        }}
      />
    </>
  );
}
