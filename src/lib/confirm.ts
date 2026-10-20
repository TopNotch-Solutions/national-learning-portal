import Swal from 'sweetalert2';
import 'sweetalert2/dist/sweetalert2.min.css';

const swalConfirm = {
  confirmButtonColor: '#1f4f8a',
  cancelButtonColor: '#6b7c93',
  reverseButtons: true,
  focusCancel: true,
};

export async function confirmAction(title: string, text: string, confirmText = 'Continue') {
  const result = await Swal.fire({
    title,
    text,
    icon: 'question',
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: 'Cancel',
    ...swalConfirm,
  });
  return result.isConfirmed;
}

export async function confirmSave(title: string, text: string) {
  return confirmAction(title, text, 'Yes, save');
}

export async function confirmDelete(title: string, text: string) {
  const result = await Swal.fire({
    title,
    text,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'Yes, delete',
    cancelButtonText: 'Cancel',
    confirmButtonColor: '#c43c32',
    cancelButtonColor: '#6b7c93',
    reverseButtons: true,
    focusCancel: true,
  });
  return result.isConfirmed;
}

export function toastSuccess(title: string) {
  return Swal.fire({
    title,
    icon: 'success',
    timer: 1600,
    showConfirmButton: false,
  });
}

export function toastError(message: string) {
  return Swal.fire({
    title: 'Something went wrong',
    text: message,
    icon: 'error',
    confirmButtonColor: '#1f4f8a',
  });
}
