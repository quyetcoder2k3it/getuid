"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Button,
  Divider,
  Drawer,
  Flex,
  Layout,
  Space,
  Tooltip,
  theme,
} from "antd";
import {
  ArrowRightOutlined,
  FacebookFilled,
  MenuOutlined,
  MoonOutlined,
  PlaySquareOutlined,
  QuestionCircleOutlined,
  SearchOutlined,
  StarOutlined,
  SunOutlined,
  TeamOutlined,
} from "@ant-design/icons";

const { Header } = Layout;

export default function SiteHeader({
  isDark,
  onToggleTheme,
}: {
  isDark: boolean;
  onToggleTheme: () => void;
}) {
  const { token } = theme.useToken();
  const pathname = usePathname();
  const isTikTok = pathname?.startsWith("/tiktok");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const closeDrawer = () => setDrawerOpen(false);

  return (
    <>
      <Header
        className="site-header"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 100,
          display: "flex",
          alignItems: "center",
          padding: "0 20px",
          background: token.colorBgContainer,
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
          height: 68,
        }}
      >
        <Flex
          align="center"
          justify="space-between"
          style={{ width: "100%", maxWidth: 1020, margin: "0 auto" }}
          gap={10}
        >
          {/* Logo */}
          <Link
            href={isTikTok ? "/tiktok" : "/"}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              textDecoration: "none",
              flexShrink: 0,
            }}
          >
            <div
              className="brand-icon"
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                background: isTikTok
                  ? "linear-gradient(135deg, #25f4ee 0%, #fe2c55 100%)"
                  : "linear-gradient(135deg, #40a9ff 0%, #1677ff 100%)",
                boxShadow: isTikTok
                  ? "0 4px 12px rgba(254, 44, 85, 0.28)"
                  : "0 4px 12px rgba(22, 119, 255, 0.28)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <SearchOutlined style={{ fontSize: 18, color: "#ffffff" }} />
            </div>
            <span
              className="brand-text"
              style={{
                fontSize: 19,
                fontWeight: 700,
                letterSpacing: -0.3,
                color: token.colorText,
                lineHeight: 1,
                whiteSpace: "nowrap",
              }}
            >
              Get<span style={{ color: "#1677ff" }}>ID</span>{" "}
              {isTikTok ? "TikTok" : "Facebook"}
            </span>
          </Link>

          {/* Center Navigation (Desktop) */}
          <nav className="header-nav" aria-label="Điều hướng chính">
            <Link
              href="/"
              style={{
                color: !isTikTok ? "#1677ff" : token.colorTextSecondary,
                fontWeight: !isTikTok ? 600 : 500,
              }}
            >
              Facebook
            </Link>
            <Link
              href="/tiktok"
              style={{
                color: isTikTok ? "#1677ff" : token.colorTextSecondary,
                fontWeight: isTikTok ? 600 : 500,
              }}
            >
              TikTok
            </Link>
            <a href="#features" style={{ color: token.colorTextSecondary }}>
              Tính năng
            </a>
            <a href="#faq" style={{ color: token.colorTextSecondary }}>
              FAQ
            </a>
            <a href="#support" style={{ color: token.colorTextSecondary }}>
              Hỗ trợ
            </a>
          </nav>

          {/* Right CTA + Theme toggle + Mobile Menu */}
          <Space size={8}>
            <Tooltip
              title={
                isDark
                  ? "Chuyển sang giao diện sáng"
                  : "Chuyển sang giao diện tối"
              }
            >
              <Button
                shape="circle"
                icon={isDark ? <SunOutlined /> : <MoonOutlined />}
                onClick={onToggleTheme}
                aria-label="Đổi giao diện sáng tối"
              />
            </Tooltip>
            <Button
              type="primary"
              size="large"
              className="header-cta-btn"
              href="https://top1smm.vn/"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                fontWeight: 600,
                borderRadius: 10,
                paddingInline: 18,
                boxShadow: "0 4px 12px rgba(22, 119, 255, 0.25)",
              }}
            >
              Top1Smm.Vn <ArrowRightOutlined style={{ marginLeft: 4 }} />
            </Button>
            <Button
              className="mobile-menu-btn"
              icon={<MenuOutlined />}
              onClick={() => setDrawerOpen(true)}
              aria-label="Mở menu điều hướng"
            />
          </Space>
        </Flex>
      </Header>

      {/* Mobile Drawer Navigation */}
      <Drawer
        title={
          <span style={{ fontWeight: 700 }}>
            Get<span style={{ color: "#1677ff" }}>ID</span> Menu
          </span>
        }
        placement="right"
        size="default"
        styles={{ wrapper: { width: 280 } }}
        open={drawerOpen}
        onClose={closeDrawer}
      >
        <Flex vertical gap={8}>
          <Link href="/" onClick={closeDrawer}>
            <Button
              block
              size="large"
              type={!isTikTok ? "primary" : "text"}
              ghost={!isTikTok}
              icon={<FacebookFilled />}
              style={{ justifyContent: "flex-start" }}
            >
              Lấy UID Facebook
            </Button>
          </Link>
          <Link href="/tiktok" onClick={closeDrawer}>
            <Button
              block
              size="large"
              type={isTikTok ? "primary" : "text"}
              ghost={isTikTok}
              icon={<PlaySquareOutlined />}
              style={{ justifyContent: "flex-start" }}
            >
              Check TikTok
            </Button>
          </Link>

          <Divider style={{ margin: "8px 0" }} />

          <Button
            block
            size="large"
            type="text"
            icon={<StarOutlined />}
            href="#features"
            onClick={closeDrawer}
            style={{ justifyContent: "flex-start" }}
          >
            Tính năng
          </Button>
          <Button
            block
            size="large"
            type="text"
            icon={<QuestionCircleOutlined />}
            href="#faq"
            onClick={closeDrawer}
            style={{ justifyContent: "flex-start" }}
          >
            Câu hỏi thường gặp
          </Button>
          <Button
            block
            size="large"
            type="text"
            icon={<TeamOutlined />}
            href="#support"
            onClick={closeDrawer}
            style={{ justifyContent: "flex-start" }}
          >
            Theo dõi & Hỗ trợ
          </Button>

          <Divider style={{ margin: "8px 0" }} />

          <Button
            block
            type="primary"
            size="large"
            href="https://top1smm.vn/"
            target="_blank"
            rel="noopener noreferrer"
            onClick={closeDrawer}
          >
            Truy cập Top1Smm.Vn <ArrowRightOutlined style={{ marginLeft: 4 }} />
          </Button>
        </Flex>
      </Drawer>
    </>
  );
}
