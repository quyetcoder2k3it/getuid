"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button, Flex, Layout, Space, Tooltip, theme } from "antd";
import {
  ArrowRightOutlined,
  MoonOutlined,
  SearchOutlined,
  SunOutlined,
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

  return (
    <Header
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
        gap={16}
      >
        {/* Logo */}
        <Link
          href={isTikTok ? "/tiktok" : "/"}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            textDecoration: "none",
            flexShrink: 0,
          }}
        >
          <div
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
            }}
          >
            <SearchOutlined style={{ fontSize: 19, color: "#ffffff" }} />
          </div>
          <span
            style={{
              fontSize: 19,
              fontWeight: 700,
              letterSpacing: -0.3,
              color: token.colorText,
              lineHeight: 1,
            }}
          >
            Get<span style={{ color: "#1677ff" }}>ID</span>{" "}
            {isTikTok ? "TikTok" : "Facebook"}
          </span>
        </Link>

        {/* Center Navigation */}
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

        {/* Right CTA + Theme toggle */}
        <Space size={10}>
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
            />
          </Tooltip>
          <Button
            type="primary"
            size="large"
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
        </Space>
      </Flex>
    </Header>
  );
}
