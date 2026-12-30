"use client";

import React, { useState } from "react";
import {
  Alert,
  App as AntdApp,
  Avatar,
  Button,
  Card,
  Col,
  Descriptions,
  Flex,
  Input,
  Row,
  Space,
  Statistic,
  Tag,
  Tooltip,
  Typography,
  theme,
} from "antd";
import {
  BookOutlined,
  CheckCircleFilled,
  CommentOutlined,
  CopyOutlined,
  CustomerServiceOutlined,
  DownloadOutlined,
  ExportOutlined,
  EyeOutlined,
  HeartOutlined,
  LinkOutlined,
  LockOutlined,
  PlaySquareOutlined,
  SearchOutlined,
  ShareAltOutlined,
  SnippetsOutlined,
  TeamOutlined,
  UserOutlined,
  VideoCameraOutlined,
} from "@ant-design/icons";
import type { TikTokCheckResult, TikTokEntityType } from "@/lib/tiktok";

const { Text, Paragraph } = Typography;

const TIKTOK_TYPE_META: Record<
  TikTokEntityType,
  { label: string; color: string }
> = {
  profile: { label: "Trang cá nhân", color: "blue" },
  video: { label: "Video", color: "magenta" },
  photo: { label: "Ảnh (Slideshow)", color: "gold" },
  live: { label: "Livestream", color: "red" },
  unknown: { label: "TikTok", color: "default" },
};

const SAMPLE_TIKTOK = [
  { label: "@tiktok", value: "https://www.tiktok.com/@tiktok" },
  { label: "@khaby.lame", value: "https://www.tiktok.com/@khaby.lame" },
];

function formatNumber(n: number): string {
  return new Intl.NumberFormat("vi-VN").format(n);
}

function formatCompact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) {
    return `${parseFloat((n / 1_000_000_000).toFixed(2))}B`;
  }
  if (abs >= 1_000_000) {
    return `${parseFloat((n / 1_000_000).toFixed(1))}M`;
  }
  if (abs >= 10_000) {
    return `${parseFloat((n / 1_000).toFixed(1))}K`;
  }
  return formatNumber(n);
}

export default function TikTokTab({ isDark }: { isDark: boolean }) {
  const { message } = AntdApp.useApp();
  const { token } = theme.useToken();

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TikTokCheckResult | null>(null);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      message.success(`Đã sao chép ${label}!`);
    } catch {
      message.error("Không thể truy cập clipboard.");
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setInput(text.trim());
        message.success("Đã dán từ clipboard.");
      } else {
        message.info("Clipboard đang trống.");
      }
    } catch {
      message.warning("Trình duyệt không cho phép đọc clipboard tự động.");
    }
  };

  const handleCheck = async (override?: string) => {
    const target = (override ?? input).trim();
    if (!target) {
      message.warning("Vui lòng nhập link TikTok hoặc @username.");
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const res = await fetch("/api/v1/tiktok", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: target }),
      });
      const json = await res.json();

      if (json?.data) {
        setResult(json.data);
        if (json.data.success) {
          message.success("Kiểm tra TikTok thành công!");
        } else {
          message.error(json.data.error || "Không lấy được thông tin TikTok.");
        }
      } else {
        const err = json?.error?.message || "Đã xảy ra lỗi khi kiểm tra.";
        setResult({ success: false, input: target, error: err });
        message.error(err);
      }
    } catch {
      const err = "Không thể kết nối tới máy chủ. Vui lòng thử lại.";
      setResult({ success: false, input: target, error: err });
      message.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Flex vertical gap={20} style={{ paddingTop: 8 }}>
      <div className="search-bar-row">
        <Input
          size="large"
          className="search-bar-input"
          prefix={<LinkOutlined style={{ color: token.colorTextQuaternary }} />}
          placeholder="Nhập link TikTok (Profile, Video, vt.tiktok.com) hoặc @username"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onPressEnter={() => handleCheck()}
          allowClear
        />
        <div className="search-bar-actions">
          <Tooltip title="Dán từ clipboard">
            <Button size="large" icon={<SnippetsOutlined />} onClick={handlePaste}>
              Dán
            </Button>
          </Tooltip>
          <Button
            type="primary"
            size="large"
            icon={<SearchOutlined />}
            loading={loading}
            onClick={() => handleCheck()}
          >
            Check TikTok
          </Button>
        </div>
      </div>

      {/* Quick Examples */}
      <Flex align="center" gap={8} wrap="wrap">
        <Text type="secondary" style={{ fontSize: 13 }}>
          Thử nhanh:
        </Text>
        {SAMPLE_TIKTOK.map((item) => (
          <Tag
            key={item.value}
            style={{ cursor: "pointer", marginInlineEnd: 0 }}
            onClick={() => {
              setInput(item.value);
              handleCheck(item.value);
            }}
          >
            {item.label}
          </Tag>
        ))}
      </Flex>

      {/* Result */}
      {result && (
        <>
          {!result.success ? (
            <Alert
              type="error"
              showIcon
              title="Không thể kiểm tra TikTok"
              description={
                result.error || "Vui lòng kiểm tra lại link TikTok và thử lại."
              }
            />
          ) : (
            <Flex vertical gap={16}>
              {/* Video / Photo Card */}
              {result.video && (
                <Card
                  type="inner"
                  style={{
                    borderColor: token.colorPrimaryBorder,
                    background: isDark
                      ? "rgba(24, 119, 242, 0.08)"
                      : "#f0f7ff",
                  }}
                >
                  <Flex
                    justify="space-between"
                    align="flex-start"
                    wrap="wrap"
                    gap={16}
                    style={{ marginBottom: 16 }}
                  >
                    <Flex align="center" gap={14} wrap="wrap">
                      {result.video.cover && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={result.video.cover}
                          alt="Video cover"
                          style={{
                            width: 72,
                            height: 96,
                            objectFit: "cover",
                            borderRadius: 10,
                            border: `1px solid ${token.colorBorderSecondary}`,
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <Flex vertical gap={4}>
                        <Space size={8} wrap>
                          <Text type="secondary" style={{ fontSize: 13 }}>
                            VIDEO ID TIKTOK
                          </Text>
                          {result.type && (
                            <Tag color={TIKTOK_TYPE_META[result.type].color}>
                              {TIKTOK_TYPE_META[result.type].label}
                            </Tag>
                          )}
                          {result.video.region && (
                            <Tag color="geekblue">{result.video.region}</Tag>
                          )}
                        </Space>
                        <Text
                          strong
                          className="uid-mono"
                          style={{
                            fontSize: "clamp(18px, 5.2vw, 26px)",
                            color: token.colorPrimary,
                            wordBreak: "break-all",
                          }}
                        >
                          {result.video.videoId}
                        </Text>
                      </Flex>
                    </Flex>

                    <Space wrap>
                      <Button
                        type="primary"
                        icon={<CopyOutlined />}
                        onClick={() =>
                          copyText(result.video!.videoId, "Video ID")
                        }
                      >
                        Copy Video ID
                      </Button>
                      {result.video.hdPlayUrl && (
                        <Button
                          type="primary"
                          ghost
                          icon={<DownloadOutlined />}
                          href={result.video.hdPlayUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Tải HD (No Logo)
                        </Button>
                      )}
                      {result.video.playUrl && (
                        <Button
                          icon={<DownloadOutlined />}
                          href={result.video.playUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Tải Video (No Logo)
                        </Button>
                      )}
                      {result.video.musicUrl && (
                        <Button
                          icon={<CustomerServiceOutlined />}
                          href={result.video.musicUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Tải MP3
                        </Button>
                      )}
                      <Button
                        icon={<ExportOutlined />}
                        href={result.video.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Mở Video
                      </Button>
                    </Space>
                  </Flex>

                  {result.video.desc && (
                    <Paragraph style={{ marginBottom: 16 }}>
                      {result.video.desc}
                    </Paragraph>
                  )}

                  {result.video.stats && (
                    <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
                      <Col xs={12} sm={8} md={4}>
                        <Card size="small">
                          <Tooltip
                            title={formatNumber(result.video.stats.views)}
                          >
                            <Statistic
                              title="Lượt xem"
                              value={formatCompact(result.video.stats.views)}
                              prefix={<EyeOutlined />}
                            />
                          </Tooltip>
                        </Card>
                      </Col>
                      <Col xs={12} sm={8} md={4}>
                        <Card size="small">
                          <Tooltip
                            title={formatNumber(result.video.stats.likes)}
                          >
                            <Statistic
                              title="Lượt thích"
                              value={formatCompact(result.video.stats.likes)}
                              prefix={<HeartOutlined />}
                            />
                          </Tooltip>
                        </Card>
                      </Col>
                      <Col xs={12} sm={8} md={4}>
                        <Card size="small">
                          <Tooltip
                            title={formatNumber(result.video.stats.comments)}
                          >
                            <Statistic
                              title="Bình luận"
                              value={formatCompact(result.video.stats.comments)}
                              prefix={<CommentOutlined />}
                            />
                          </Tooltip>
                        </Card>
                      </Col>
                      <Col xs={12} sm={8} md={4}>
                        <Card size="small">
                          <Tooltip
                            title={formatNumber(result.video.stats.shares)}
                          >
                            <Statistic
                              title="Chia sẻ"
                              value={formatCompact(result.video.stats.shares)}
                              prefix={<ShareAltOutlined />}
                            />
                          </Tooltip>
                        </Card>
                      </Col>
                      {result.video.stats.saves !== undefined && (
                        <Col xs={12} sm={8} md={4}>
                          <Card size="small">
                            <Tooltip
                              title={formatNumber(result.video.stats.saves)}
                            >
                              <Statistic
                                title="Lưu"
                                value={formatCompact(result.video.stats.saves)}
                                prefix={<BookOutlined />}
                              />
                            </Tooltip>
                          </Card>
                        </Col>
                      )}
                      {result.video.stats.downloads !== undefined && (
                        <Col xs={12} sm={8} md={4}>
                          <Card size="small">
                            <Tooltip
                              title={formatNumber(result.video.stats.downloads)}
                            >
                              <Statistic
                                title="Lượt tải"
                                value={formatCompact(
                                  result.video.stats.downloads
                                )}
                                prefix={<DownloadOutlined />}
                              />
                            </Tooltip>
                          </Card>
                        </Col>
                      )}
                    </Row>
                  )}

                  {result.video.images && result.video.images.length > 0 && (
                    <div style={{ marginBottom: 16 }}>
                      <Text strong style={{ display: "block", marginBottom: 8 }}>
                        Ảnh Slideshow ({result.video.images.length} ảnh):
                      </Text>
                      <Row gutter={[10, 10]}>
                        {result.video.images.map((imgUrl, i) => (
                          <Col xs={12} sm={8} md={6} key={i}>
                            <a
                              href={imgUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={imgUrl}
                                alt={`TikTok photo ${i + 1}`}
                                style={{
                                  width: "100%",
                                  height: 140,
                                  objectFit: "cover",
                                  borderRadius: 8,
                                  border: `1px solid ${token.colorBorderSecondary}`,
                                }}
                              />
                            </a>
                          </Col>
                        ))}
                      </Row>
                    </div>
                  )}

                  {(result.video.duration !== undefined ||
                    result.video.createTime ||
                    result.video.music?.title) && (
                    <Descriptions size="small" bordered column={1}>
                      {result.video.duration !== undefined && (
                        <Descriptions.Item label="Thời lượng">
                          {result.video.duration} giây
                        </Descriptions.Item>
                      )}
                      {result.video.createTime && (
                        <Descriptions.Item label="Ngày đăng">
                          {new Date(
                            result.video.createTime * 1000
                          ).toLocaleString("vi-VN")}
                        </Descriptions.Item>
                      )}
                      {result.video.music?.title && (
                        <Descriptions.Item label="Âm thanh / Nhạc">
                          <Space size={6}>
                            <CustomerServiceOutlined />
                            <Text>
                              {result.video.music.title}
                              {result.video.music.author
                                ? ` — ${result.video.music.author}`
                                : ""}
                            </Text>
                          </Space>
                        </Descriptions.Item>
                      )}
                    </Descriptions>
                  )}
                </Card>
              )}

              {/* User / Author Profile Card */}
              {result.user && (
                <Card
                  type="inner"
                  title={
                    result.video
                      ? "Thông tin kênh đăng video"
                      : "Thông tin tài khoản TikTok"
                  }
                  extra={
                    <Button
                      size="small"
                      icon={<ExportOutlined />}
                      href={result.user.profileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Mở kênh TikTok
                    </Button>
                  }
                >
                  <Flex
                    align="center"
                    gap={16}
                    wrap="wrap"
                    style={{ marginBottom: 16 }}
                  >
                    <Avatar
                      size={64}
                      src={result.user.avatar}
                      icon={<UserOutlined />}
                    />
                    <Flex vertical gap={4} style={{ flex: 1, minWidth: 200 }}>
                      <Space size={6} wrap>
                        <Text strong style={{ fontSize: 18 }}>
                          {result.user.nickname || `@${result.user.username}`}
                        </Text>
                        {result.user.verified && (
                          <Tooltip title="Tài khoản đã xác minh (Tick xanh)">
                            <CheckCircleFilled
                              style={{ color: "#20d5ec", fontSize: 16 }}
                            />
                          </Tooltip>
                        )}
                        {result.user.privateAccount && (
                          <Tag icon={<LockOutlined />} color="warning">
                            Riêng tư
                          </Tag>
                        )}
                        {result.user.region && (
                          <Tag>{result.user.region}</Tag>
                        )}
                      </Space>
                      <Text type="secondary">@{result.user.username}</Text>
                      {result.user.bio && (
                        <Paragraph
                          type="secondary"
                          style={{ marginBottom: 0, fontSize: 13 }}
                        >
                          {result.user.bio}
                        </Paragraph>
                      )}
                    </Flex>
                  </Flex>

                  {result.user.stats && (
                    <Row gutter={[10, 10]} style={{ marginBottom: 16 }}>
                      <Col xs={12} sm={6}>
                        <Card size="small" style={{ height: "100%" }}>
                          <Tooltip
                            title={formatNumber(result.user.stats.followers)}
                          >
                            <Statistic
                              title="Follower"
                              value={formatCompact(result.user.stats.followers)}
                              prefix={<TeamOutlined />}
                            />
                          </Tooltip>
                        </Card>
                      </Col>
                      <Col xs={12} sm={6}>
                        <Card size="small" style={{ height: "100%" }}>
                          <Tooltip
                            title={formatNumber(result.user.stats.following)}
                          >
                            <Statistic
                              title="Đang follow"
                              value={formatCompact(result.user.stats.following)}
                              prefix={<UserOutlined />}
                            />
                          </Tooltip>
                        </Card>
                      </Col>
                      <Col xs={12} sm={6}>
                        <Card size="small" style={{ height: "100%" }}>
                          <Tooltip
                            title={formatNumber(result.user.stats.likes)}
                          >
                            <Statistic
                              title="Tổng thích"
                              value={formatCompact(result.user.stats.likes)}
                              prefix={<HeartOutlined />}
                            />
                          </Tooltip>
                        </Card>
                      </Col>
                      <Col xs={12} sm={6}>
                        <Card size="small" style={{ height: "100%" }}>
                          <Tooltip
                            title={formatNumber(result.user.stats.videos)}
                          >
                            <Statistic
                              title="Số video"
                              value={formatCompact(result.user.stats.videos)}
                              prefix={<VideoCameraOutlined />}
                            />
                          </Tooltip>
                        </Card>
                      </Col>
                    </Row>
                  )}

                  <Descriptions size="small" bordered column={1}>
                    {result.user.uid && (
                      <Descriptions.Item label="User ID (UID)">
                        <Space size="small" wrap>
                          <Text
                            strong
                            className="uid-mono"
                            style={{ color: token.colorPrimary, fontSize: 16 }}
                          >
                            {result.user.uid}
                          </Text>
                          <Button
                            type="primary"
                            size="small"
                            icon={<CopyOutlined />}
                            onClick={() =>
                              copyText(result.user!.uid, "TikTok UID")
                            }
                          >
                            Copy UID
                          </Button>
                        </Space>
                      </Descriptions.Item>
                    )}
                    {result.user.secUid && (
                      <Descriptions.Item label="SecUID">
                        <Flex align="center" gap={8} wrap="wrap">
                          <Text
                            code
                            className="uid-mono"
                            style={{ wordBreak: "break-all", fontSize: 12 }}
                          >
                            {result.user.secUid}
                          </Text>
                          <Button
                            size="small"
                            icon={<CopyOutlined />}
                            onClick={() =>
                              copyText(result.user!.secUid!, "SecUID")
                            }
                          >
                            Copy SecUID
                          </Button>
                        </Flex>
                      </Descriptions.Item>
                    )}
                    <Descriptions.Item label="Username">
                      <Space size="small">
                        <Text strong>@{result.user.username}</Text>
                        <Button
                          type="link"
                          size="small"
                          icon={<CopyOutlined />}
                          onClick={() =>
                            copyText(result.user!.username, "Username")
                          }
                        >
                          Copy
                        </Button>
                      </Space>
                    </Descriptions.Item>
                  </Descriptions>
                </Card>
              )}
            </Flex>
          )}
        </>
      )}

      {/* Quick info note */}
      {!result && (
        <Alert
          type="info"
          showIcon
          icon={<PlaySquareOutlined />}
          title="Hỗ trợ kiểm tra đầy đủ thông tin TikTok"
          description="Lấy User ID (UID), SecUID, thống kê Follower / Following / Tổng thích / Số video của kênh, hoặc Video ID, lượt xem, thích, bình luận, chia sẻ, lưu và thông tin kênh từ link video / vt.tiktok.com."
        />
      )}
    </Flex>
  );
}
