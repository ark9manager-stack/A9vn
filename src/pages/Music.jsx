import React from "react";
import { useMusicPage } from "../hooks/useMusicPages";

import MusicSearchBar from "../components/Music/MusicSearchBar";
import MusicGrid from "../components/Music/MusicGrid";
import Pagination from "../components/Music/Pagination";
import AlbumDeck from "../components/Music/AlbumDeck";

// ── sub-components ────────────────────────────────────────────────

function LoadingState() {
  return (
    <div role="status" className="music-grid-wrap">
      <span className="sr-only">Đang tải album...</span>
      <div className="music-grid" aria-hidden="true">
        {Array.from({ length: 10 }, (_, index) => (
          <div
            key={index}
            className="w-full rounded-lg border border-white/10 bg-white/[0.04] motion-safe:animate-pulse max-sm:h-[88px] max-sm:[&:nth-child(n+6)]:hidden sm:aspect-square"
          />
        ))}
      </div>
    </div>
  );
}

function ErrorState({ onRetry }) {
  return (
    <p className="text-center text-red-400 mt-10">
      Không tải được album.{" "}
      <button type="button" className="text-primary underline" onClick={onRetry}>Thử lại</button>
    </p>
  );
}

function RemoteSearchIndicator() {
  return (
    <div className="text-center text-gray-300 text-sm mb-3">
      Đang tìm theo tên bài hát...
    </div>
  );
}

// ── page ──────────────────────────────────────────────────────────

const Music = () => {
  const {
    loadingAlbums,
    errorAlbums,
    loadingSongs,
    errorSongs,

    searchTerm,
    setSearchTerm,
    qNorm,
    remoteSearching,
    searchFailed,
    retryLoad,

    currentAlbums,
    filteredAlbums,
    startIndex,

    currentPage,
    totalPages,
    handlePageChange,

    selectedAlbum,
    playlistItems,
    currentSongIndex,

    playlistOpen,

    handleSelectAlbum,
    openSongModal,
    closePlaylist,
  } = useMusicPage();

  const showPaging = filteredAlbums.length > 0 && totalPages > 1;

  return (
    <div
      id="music"
      className="flex min-h-[calc(100vh-104px)] w-full flex-col justify-start py-4 sm:h-[calc(100vh-104px)] sm:min-h-0 sm:justify-center sm:overflow-hidden sm:py-6"
    >
      <div className="w-full max-w-7xl mx-auto px-3 sm:px-4 md:px-8 lg:px-16 flex flex-col">
        <div className="w-full flex flex-col px-0 sm:px-2 md:px-6">
          {/* ── loading / error ── */}
          {loadingAlbums && <LoadingState />}
          {errorAlbums && <ErrorState onRetry={retryLoad} />}

          {/* ── search ── */}
          {!loadingAlbums && (
            <MusicSearchBar
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              setCurrentPage={() => handlePageChange(1)}
            />
          )}

          {/* ── remote search indicator ── */}
          {!loadingAlbums && qNorm.length >= 2 && remoteSearching && (
            <RemoteSearchIndicator />
          )}

          {!loadingAlbums && !errorAlbums && qNorm && !remoteSearching && !filteredAlbums.length && (
            <p role="status" className="my-6 text-center text-sm text-gray-300">
              {searchFailed ? (
                <>Không thể tìm bài hát.{" "}
                  <button type="button" className="text-primary underline" onClick={retryLoad}>Thử lại</button>
                </>
              ) : qNorm.length < 2 ? "Nhập ít nhất 2 ký tự để tìm album." : "Không tìm thấy album hoặc bài hát phù hợp."}
            </p>
          )}

          {/* ── album grid ── */}
          {!loadingAlbums && (
            <MusicGrid
              songs={currentAlbums}
              startIndex={startIndex}
              onSelectMusic={handleSelectAlbum}
              className="hidden sm:block"
            />
          )}

          {!loadingAlbums && (
            <MusicGrid
              songs={filteredAlbums}
              startIndex={0}
              onSelectMusic={handleSelectAlbum}
              className="block sm:hidden"
              scrollable
            />
          )}

          {/* ── pagination ── */}
          {showPaging && (
            <Pagination
              totalPages={totalPages}
              currentPage={currentPage}
              handlePageChange={handlePageChange}
              className="hidden sm:flex"
            />
          )}
        </div>

        {/* playlist deck */}
        <AlbumDeck
          open={playlistOpen}
          albumName={selectedAlbum?.name || "PLAYLIST"}
          albumCover={selectedAlbum?.url || ""}
          playlist={playlistItems}
          currentIndex={currentSongIndex}
          onSelectSong={openSongModal}
          onClose={closePlaylist}
          loading={loadingSongs}
          error={errorSongs}
          onRetry={retryLoad}
        />
      </div>
    </div>
  );
};

export default Music;
