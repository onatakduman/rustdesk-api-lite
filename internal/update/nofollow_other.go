//go:build !unix

package update

import (
	"errors"
	"os"
)

// openNoFollow refuses links; the updater runs on Linux, so this only has to be safe.
func openNoFollow(path string) (*os.File, error) {
	fi, err := os.Lstat(path)
	if err != nil {
		return nil, err
	}
	if !fi.Mode().IsRegular() {
		return nil, errors.New("not a plain file")
	}
	return os.Open(path)
}
