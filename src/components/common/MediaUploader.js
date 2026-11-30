import React, { useState, useEffect, useRef, useCallback } from "react";
import PropTypes from "prop-types";
import {
  Box,
  Flex,
  HStack,
  VStack,
  Text,
  Image,
  IconButton,
  Badge,
  Icon,
  Tooltip,
  useColorModeValue,
} from "@chakra-ui/react";
import { useAppToast } from "components/feedback";
import {
  FaCloudUploadAlt,
  FaTrash,
  FaUndo,
  FaStar,
} from "react-icons/fa";

const EMPTY_ARRAY = [];

/**
 * MediaUploader Component
 *
 * Safe media management with deferred deletion:
 * - Existing server images are NEVER deleted immediately on remove.
 *   They are marked `pendingDeletion` and can be undone before saving.
 * - Client file picker with drag-and-drop & previews.
 * - Enforces max count (default 5), file size limit (default 5MB), and allowed types.
 * - Primary/Cover selection: moves item to index 0, labeled with a prominent "Cover" badge.
 */
export default function MediaUploader({
  existingImages = EMPTY_ARRAY,
  newFiles = EMPTY_ARRAY,
  onChange,
  maxImages = 5,
  maxSizeBytes = 5 * 1024 * 1024, // 5MB
  acceptedTypes = ["image/jpeg", "image/png", "image/webp"],
  isDisabled = false,
  helperText = "PNG, JPG, or WEBP up to 5MB. Maximum 5 images. The first image is the cover.",
  ...rest
}) {
  const [items, setItems] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);
  const isInternalUpdateRef = useRef(false);
  const prevPropsKeyRef = useRef("");
  const toast = useAppToast();

  // Hoist all useColorModeValue calls strictly to top-level (Rules of Hooks)
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const dropzoneBorder = useColorModeValue("teal.300", "teal.500");
  const dropzoneBg = useColorModeValue("teal.50", "rgba(15, 118, 110, 0.1)");
  const cardBg = useColorModeValue("white", "gray.800");
  const iconBg = useColorModeValue("teal.50", "teal.900");
  const iconColor = useColorModeValue("teal.600", "teal.200");
  const helperColor = useColorModeValue("gray.500", "gray.400");
  const counterColor = useColorModeValue("gray.600", "gray.400");
  const thumbBg = useColorModeValue("gray.50", "gray.900");

  // Compute stable fingerprint of incoming props so empty default arrays never loop
  const safeExisting = Array.isArray(existingImages) ? existingImages : EMPTY_ARRAY;
  const safeNewFiles = Array.isArray(newFiles) ? newFiles : EMPTY_ARRAY;
  const propsKey = JSON.stringify({
    e: safeExisting.map((img) =>
      typeof img === "string" ? img : img?.public_id || img?._id || img?.url || ""
    ),
    n: safeNewFiles.map((f) => (f instanceof File ? `${f.name}-${f.size}` : f?.file?.name || "")),
  });

  // Synchronize internal item list from props only on external changes
  useEffect(() => {
    if (isInternalUpdateRef.current) {
      isInternalUpdateRef.current = false;
      prevPropsKeyRef.current = propsKey;
      return;
    }

    if (prevPropsKeyRef.current === propsKey) {
      return;
    }
    prevPropsKeyRef.current = propsKey;

    const existingItems = safeExisting.map((img, idx) => {
      const url = typeof img === "string" ? img : img?.url || img?.preview || "";
      const id = typeof img === "object" ? img?.public_id || img?._id || url : url;
      return {
        id: id || `exist-${idx}`,
        url,
        raw: img,
        isExisting: true,
        pendingDeletion: false,
      };
    });

    const newItems = safeNewFiles.map((fileObj, idx) => {
      const file = fileObj instanceof File ? fileObj : fileObj.file;
      const preview = fileObj.preview || (file ? URL.createObjectURL(file) : "");
      return {
        id: `new-${idx}-${file?.name || ""}`,
        url: preview,
        file,
        isExisting: false,
        pendingDeletion: false,
      };
    });

    setItems([...existingItems, ...newItems]);
  }, [propsKey, safeExisting, safeNewFiles]);

  // Notify parent of updated state
  const notifyChange = useCallback(
    (updatedItems) => {
      if (!onChange) return;

      isInternalUpdateRef.current = true;

      const activeExisting = updatedItems
        .filter((it) => it.isExisting && !it.pendingDeletion)
        .map((it) => it.raw || it.url);

      const pendingDeletions = updatedItems
        .filter((it) => it.isExisting && it.pendingDeletion)
        .map((it) => it.raw || it.url);

      const queuedFiles = updatedItems
        .filter((it) => !it.isExisting && !it.pendingDeletion)
        .map((it) => it.file);

      onChange({
        activeImages: activeExisting,
        pendingDeletions,
        newFiles: queuedFiles,
        allItems: updatedItems,
      });
    },
    [onChange]
  );

  // File validation
  const validateFiles = useCallback(
    (incomingFiles) => {
      const valid = [];
      const currentActiveCount = items.filter((it) => !it.pendingDeletion).length;
      let remainingSlots = maxImages - currentActiveCount;

      if (remainingSlots <= 0) {
        toast({
          title: "Image limit reached",
          description: `You can upload at most ${maxImages} images. Remove an existing image first.`,
          status: "warning",
          duration: 3500,
          isClosable: true,
        });
        return valid;
      }

      for (const file of incomingFiles) {
        if (remainingSlots <= 0) {
          toast({
            title: "Some images were not added",
            description: `Only ${maxImages} images are allowed in total.`,
            status: "warning",
            duration: 3500,
            isClosable: true,
          });
          break;
        }

        if (!acceptedTypes.includes(file.type)) {
          toast({
            title: "Invalid file type",
            description: `"${file.name}" is not an accepted format (${acceptedTypes.join(", ")}).`,
            status: "error",
            duration: 3500,
            isClosable: true,
          });
          continue;
        }

        if (file.size > maxSizeBytes) {
          toast({
            title: "File too large",
            description: `"${file.name}" exceeds the 5MB size limit.`,
            status: "error",
            duration: 3500,
            isClosable: true,
          });
          continue;
        }

        valid.push(file);
        remainingSlots -= 1;
      }

      return valid;
    },
    [items, maxImages, acceptedTypes, maxSizeBytes, toast]
  );

  const handleFilesAdded = useCallback(
    (fileList) => {
      const files = Array.from(fileList || []);
      const validFiles = validateFiles(files);
      if (validFiles.length === 0) return;

      const newItems = validFiles.map((file, idx) => ({
        id: `new-${Date.now()}-${idx}`,
        url: URL.createObjectURL(file),
        file,
        isExisting: false,
        pendingDeletion: false,
      }));

      const nextItems = [...items, ...newItems];
      setItems(nextItems);
      notifyChange(nextItems);
    },
    [items, validateFiles, notifyChange]
  );

  // Mark item for deletion or undo deletion
  const handleToggleDelete = useCallback(
    (id) => {
      const targetIndex = items.findIndex((it) => it.id === id);
      if (targetIndex === -1) return;

      const target = items[targetIndex];

      let nextItems;
      if (!target.isExisting) {
        // If it's a newly added file that hasn't touched the server, remove immediately
        if (target.url && target.url.startsWith("blob:")) {
          URL.revokeObjectURL(target.url);
        }
        nextItems = items.filter((it) => it.id !== id);
      } else {
        // Deferred deletion for existing server image
        nextItems = items.map((it) =>
          it.id === id ? { ...it, pendingDeletion: !it.pendingDeletion } : it
        );
      }

      setItems(nextItems);
      notifyChange(nextItems);
    },
    [items, notifyChange]
  );

  // Set as Cover (move to index 0 among active items)
  const handleMakeCover = useCallback(
    (id) => {
      const targetIndex = items.findIndex((it) => it.id === id);
      if (targetIndex <= 0) return;

      const target = items[targetIndex];
      const restItems = items.filter((it) => it.id !== id);
      const nextItems = [target, ...restItems];

      setItems(nextItems);
      notifyChange(nextItems);
    },
    [items, notifyChange]
  );

  // Drag and drop handlers
  const handleDragOver = (e) => {
    e.preventDefault();
    if (!isDisabled) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (isDisabled) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesAdded(e.dataTransfer.files);
    }
  };

  const activeCount = items.filter((it) => !it.pendingDeletion).length;
  const pendingCount = items.filter((it) => it.pendingDeletion).length;
  const firstActiveIdx = items.findIndex((it) => !it.pendingDeletion);

  return (
    <Box w="100%" {...rest}>
      {/* Dropzone */}
      <Box
        border="2px dashed"
        borderColor={isDragging ? dropzoneBorder : borderColor}
        bg={isDragging ? dropzoneBg : cardBg}
        borderRadius="12px"
        p={5}
        textAlign="center"
        cursor={isDisabled || activeCount >= maxImages ? "not-allowed" : "pointer"}
        transition="all 0.2s ease"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => {
          if (!isDisabled && activeCount < maxImages && fileInputRef.current) {
            fileInputRef.current.click();
          }
        }}
        _hover={
          !isDisabled && activeCount < maxImages
            ? { borderColor: dropzoneBorder, bg: dropzoneBg }
            : {}
        }
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={acceptedTypes.join(",")}
          style={{ display: "none" }}
          disabled={isDisabled || activeCount >= maxImages}
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              handleFilesAdded(e.target.files);
              e.target.value = "";
            }
          }}
        />

        <VStack spacing={2} align="center">
          <Flex
            boxSize="40px"
            borderRadius="full"
            bg={iconBg}
            color={iconColor}
            align="center"
            justify="center"
          >
            <Icon as={FaCloudUploadAlt} boxSize={5} />
          </Flex>
          <Text fontSize="sm" fontWeight="600">
            {activeCount >= maxImages
              ? "Maximum images reached"
              : "Drag & drop photos here, or click to browse"}
          </Text>
          <Text fontSize="xs" color={helperColor}>
            {helperText}
          </Text>
        </VStack>
      </Box>

      {/* Counter bar */}
      <HStack justify="space-between" mt={3} px={1}>
        <Text fontSize="xs" color={counterColor}>
          <strong>{activeCount}</strong> / {maxImages} active images
          {pendingCount > 0 && (
            <Badge ml={2} colorScheme="red" variant="subtle" fontSize="2xs">
              {pendingCount} queued for deletion
            </Badge>
          )}
        </Text>
      </HStack>

      {/* Thumbnails grid */}
      {items.length > 0 && (
        <Flex wrap="wrap" gap={3} mt={4}>
          {items.map((item, idx) => {
            const isFirstActive = !item.pendingDeletion && firstActiveIdx === idx;

            return (
              <Box
                key={item.id}
                position="relative"
                boxSize="108px"
                borderRadius="10px"
                overflow="hidden"
                border="2px solid"
                borderColor={
                  item.pendingDeletion
                    ? "red.300"
                    : isFirstActive
                    ? "teal.500"
                    : borderColor
                }
                bg={thumbBg}
                boxShadow="sm"
                opacity={item.pendingDeletion ? 0.45 : 1}
                transition="all 0.2s"
              >
                <Image
                  src={item.url}
                  alt={`Upload ${idx + 1}`}
                  boxSize="100%"
                  objectFit="cover"
                  filter={item.pendingDeletion ? "grayscale(80%)" : "none"}
                />

                {/* Cover badge */}
                {isFirstActive && (
                  <Badge
                    position="absolute"
                    top={1.5}
                    left={1.5}
                    colorScheme="teal"
                    variant="solid"
                    fontSize="2xs"
                    px={1.5}
                    py={0.5}
                    borderRadius="4px"
                    display="flex"
                    alignItems="center"
                    gap={1}
                  >
                    <Icon as={FaStar} boxSize={2.5} /> Cover
                  </Badge>
                )}

                {/* Strikethrough notice if queued for deletion */}
                {item.pendingDeletion && (
                  <Flex
                    position="absolute"
                    inset={0}
                    bg="rgba(220, 38, 38, 0.4)"
                    align="center"
                    justify="center"
                  >
                    <Badge colorScheme="red" variant="solid" fontSize="2xs">
                      Will delete
                    </Badge>
                  </Flex>
                )}

                {/* Actions overlay */}
                <HStack
                  position="absolute"
                  bottom={1.5}
                  right={1.5}
                  spacing={1}
                  bg="rgba(0,0,0,0.6)"
                  p={1}
                  borderRadius="6px"
                >
                  {!item.pendingDeletion && !isFirstActive && (
                    <Tooltip label="Set as Cover" fontSize="2xs">
                      <IconButton
                        size="xs"
                        variant="ghost"
                        colorScheme="yellow"
                        color="yellow.300"
                        icon={<FaStar />}
                        aria-label="Set as cover image"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMakeCover(item.id);
                        }}
                      />
                    </Tooltip>
                  )}

                  {item.pendingDeletion ? (
                    <Tooltip label="Undo deletion" fontSize="2xs">
                      <IconButton
                        size="xs"
                        colorScheme="green"
                        icon={<FaUndo />}
                        aria-label="Undo deletion"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleDelete(item.id);
                        }}
                      />
                    </Tooltip>
                  ) : (
                    <Tooltip label="Remove image" fontSize="2xs">
                      <IconButton
                        size="xs"
                        variant="ghost"
                        colorScheme="red"
                        color="red.300"
                        icon={<FaTrash />}
                        aria-label="Remove image"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleDelete(item.id);
                        }}
                      />
                    </Tooltip>
                  )}
                </HStack>
              </Box>
            );
          })}
        </Flex>
      )}
    </Box>
  );
}

MediaUploader.propTypes = {
  existingImages: PropTypes.arrayOf(
    PropTypes.oneOfType([PropTypes.string, PropTypes.object])
  ),
  newFiles: PropTypes.arrayOf(
    PropTypes.oneOfType([PropTypes.instanceOf(File), PropTypes.object])
  ),
  onChange: PropTypes.func,
  maxImages: PropTypes.number,
  maxSizeBytes: PropTypes.number,
  acceptedTypes: PropTypes.arrayOf(PropTypes.string),
  isDisabled: PropTypes.bool,
  helperText: PropTypes.string,
};
