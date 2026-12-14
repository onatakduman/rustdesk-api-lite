//go:build unix

package update

import (
	"os"
	"syscall"
)

// openNoFollow opens a file for reading without following a link in its
// place, and without waiting when it is a named pipe.
func openNoFollow(path string) (*os.File, error) {
	return os.OpenFile(path, os.O_RDONLY|syscall.O_NOFOLLOW|syscall.O_NONBLOCK, 0)
}
