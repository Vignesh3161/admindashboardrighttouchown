import React from "react";
import { Box, SimpleGrid } from "@chakra-ui/react";
import { KpiCard } from "components/common";
import {
  MdAttachMoney,
  MdEdit,
  MdOutlineAccountBalanceWallet,
  MdTrendingUp,
} from "react-icons/md";
import { FaExchangeAlt } from "react-icons/fa";
import { formatPercent } from "./normalizers";

function FilterCard({ active, onClick, children }) {
  if (!onClick) return children;

  const handleKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onClick();
    }
  };

  return (
    <Box
      role="button"
      tabIndex={0}
      aria-pressed={active}
      cursor="pointer"
      borderRadius="12px"
      transition="box-shadow 0.15s ease"
      boxShadow={active ? "0 0 0 2px #0F766E" : "none"}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      _focusVisible={{
        outline: "2px solid",
        outlineColor: "teal.500",
        outlineOffset: "2px",
      }}
    >
      {children}
    </Box>
  );
}

export default function KpiBanner({
  stats,
  isLoading,
  platformFallbackPercentage,
  ruleType,
  margin,
  onSelectAll,
  onSelectCustom,
  onSelectDefault,
  onSelectHighMargin,
}) {
  const value = (number) => (isLoading ? "…" : number);

  return (
    <SimpleGrid
      columns={{ base: 1, sm: 2, lg: 3, xl: 5 }}
      spacing={3}
      mb={4}
    >
      <FilterCard
        active={ruleType === "all" && margin === "all"}
        onClick={onSelectAll}
      >
        <KpiCard
          title="Total services"
          value={value(stats.total)}
          footnote={`${stats.active} active • ${stats.inactive} inactive`}
          icon={MdAttachMoney}
          iconBg="teal.50"
          iconColor="teal.600"
        />
      </FilterCard>

      <FilterCard active={ruleType === "custom"} onClick={onSelectCustom}>
        <KpiCard
          title="Custom rates"
          value={value(stats.custom)}
          footnote="Explicit service rules"
          icon={MdEdit}
          iconBg="purple.50"
          iconColor="purple.600"
        />
      </FilterCard>

      <FilterCard active={ruleType === "default"} onClick={onSelectDefault}>
        <KpiCard
          title="Default fallback"
          value={value(stats.defaults)}
          footnote={`Platform default ${formatPercent(
            platformFallbackPercentage
          )}`}
          icon={MdOutlineAccountBalanceWallet}
          iconBg="blue.50"
          iconColor="blue.600"
        />
      </FilterCard>

      <KpiCard
        title="Average effective rate"
        value={isLoading ? "…" : formatPercent(stats.average)}
        footnote="Across all services"
        icon={FaExchangeAlt}
        iconBg="cyan.50"
        iconColor="cyan.600"
      />

      <FilterCard active={margin === "high"} onClick={onSelectHighMargin}>
        <KpiCard
          title="High margin (>20%)"
          value={value(stats.highMargin)}
          footnote="Click to review"
          icon={MdTrendingUp}
          iconBg="green.50"
          iconColor="green.600"
        />
      </FilterCard>
    </SimpleGrid>
  );
}
